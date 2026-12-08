import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject, SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'
import { other, type Side } from '../shared/board'
import { CPU_LOOK } from '../shared/catalog'
import { AWAY_MS, type ClientMsg, type RoomView, type ServerMsg } from '../shared/protocol'
import { type GameState, legalMoves } from '../shared/rules'
import type { Lobby } from './lobby'
import type { Table } from './table'
import { connect, makeRoom, register, type TestSocket } from './testing'

const viewOf = (m: ServerMsg) => (m as Extract<ServerMsg, { t: 'view' }>).view
const nextView = async (s: TestSocket, pred: (v: RoomView) => boolean = () => true) =>
  viewOf(await s.next('view', m => pred(viewOf(m))))
const stub = (id: string) => env.ROOM.get(env.ROOM.idFromName(id))
const moveFor = (g: GameState, side: Side): ClientMsg => {
  const m = legalMoves({ ...g, turn: side })[0]
  return { t: 'move', from: m.from, path: m.path }
}

async function pair() {
  const id = await makeRoom()
  const tokenA = await register('มิว')
  const a = await connect(id, tokenA)
  await nextView(a)
  const b = await connect(id, await register('ต้น'))
  const game = (await nextView(b, v => v.phase === 'playing')).game!
  await nextView(a, v => v.phase === 'playing')
  const sockets = { south: a, north: b }
  return { id, a, b, tokenA, game, mover: sockets[game.turn], waiter: sockets[other(game.turn)] }
}

test('two players get a starting view each', async () => {
  const id = await makeRoom()
  const a = await connect(id, await register('มิว'))
  expect((await nextView(a)).phase).toBe('waiting')
  const b = await connect(id, await register('ต้น'))
  const va = await nextView(a)
  const vb = await nextView(b)
  expect([va.phase, va.you, vb.phase, vb.you]).toEqual(['playing', 'south', 'playing', 'north'])
})

test('server rejects illegal moves and moves out of turn', async () => {
  const { a, b, game, mover, waiter } = await pair()
  const theirs = moveFor(game, other(game.turn))
  waiter.send(theirs)
  expect(await waiter.next('error')).toEqual({ t: 'error', code: 'not_your_turn' })
  mover.send(theirs)
  expect(await mover.next('error')).toEqual({ t: 'error', code: 'illegal' })
  mover.send(moveFor(game, game.turn))
  await nextView(a, v => v.game!.plies === 1)
  await nextView(b, v => v.game!.plies === 1)
})

test('unknown room, wrong pin, full room and bad token are refused', async () => {
  const token = await register('มิว')
  expect(await (await connect('zzzzzzzz', token)).closed).toBe(4004)
  expect(await (await connect('NOPE', token)).closed).toBe(4004)
  const id = await makeRoom({ locked: true, pin: '1234' })
  expect((await SELF.fetch(`https://x/api/rooms/${id}/ws?token=${token}`)).status).toBe(426)
  expect(await (await connect(id, token)).closed).toBe(4003)
  expect(await (await connect(id, token, '9999')).closed).toBe(4003)
  await nextView(await connect(id, token, '1234'))
  await nextView(await connect(id, await register('ต้น'), '1234'))
  expect(await (await connect(id, await register('ฟ้า'), '1234')).closed).toBe(4009)
  expect(await (await connect(id, 'f'.repeat(64))).closed).toBe(4001)
})

test('junk message keeps the socket open', async () => {
  const { a, b } = await pair()
  a.send('nope')
  a.send('x'.repeat(5000))
  a.send(JSON.stringify({ t: 'move', from: 99, path: [1] }))
  a.send(JSON.stringify({ t: 'chat', text: 5 }))
  a.ws.send(new Uint8Array([1, 2, 3]))
  a.send({ t: 'emote', e: 'wai' })
  expect(await b.next('emote')).toEqual({ t: 'emote', side: 'south', e: 'wai' })
})

test('lift and emotes reach only the opponent', async () => {
  const { game, mover, waiter } = await pair()
  const seen: string[] = []
  mover.ws.addEventListener('message', e => {
    seen.push(JSON.parse(e.data as string).t)
  })
  const from = legalMoves(game)[0].from
  mover.send({ t: 'lift', sq: from })
  expect(await waiter.next('lift')).toEqual({ t: 'lift', sq: from })
  mover.send({ t: 'emote', e: 'laugh' })
  expect(await waiter.next('emote')).toEqual({ t: 'emote', side: game.turn, e: 'laugh' })
  mover.send({ t: 'chat', text: 'สวัสดี' })
  await nextView(mover, v => v.chat.length === 1)
  expect(seen).toEqual(['view'])
})

test('second socket for same player replaces the first and stays online', async () => {
  const { id, a, b, tokenA } = await pair()
  const a2 = await connect(id, tokenA)
  expect(await a.closed).toBe(4000)
  a2.send({ t: 'chat', text: 'กลับมาแล้ว' })
  const v = await nextView(b, v => v.chat.some(l => l.text === 'กลับมาแล้ว'))
  expect(v.players.south).toMatchObject({ online: true, awaySince: null })
})

test('a client closing with the replaced code is still marked away', async () => {
  const { a, b } = await pair()
  a.ws.close(4000)
  const v = await nextView(b, v => v.players.south!.online === false)
  expect(v.players.south!.awaySince).toEqual(expect.any(Number))
})

test('reconnect within 60 s continues the game', async () => {
  const { id, a, b, tokenA, game, mover } = await pair()
  mover.send(moveFor(game, game.turn))
  await nextView(b, v => v.game!.plies === 1)
  a.ws.close(1000)
  await nextView(b, v => v.players.south!.online === false)
  const a2 = await connect(id, tokenA)
  expect((await nextView(a2)).game!.plies).toBe(1)
  await nextView(b, v => v.players.south!.online === true)
})

test('away for more than 60 s loses', async () => {
  const { id, a, b } = await pair()
  a.ws.close(1000)
  await nextView(b, v => v.players.south!.online === false)
  await runInDurableObject(stub(id), async (_room, state) => {
    const t = (await state.storage.get<Table>('table'))!
    const south = t.seats.find(s => s.side === 'south')!
    south.awaySince = south.awaySince! - AWAY_MS
    await state.storage.put('table', t)
  })
  expect(await runDurableObjectAlarm(stub(id))).toBe(true)
  const v = await nextView(b, v => v.result !== null)
  expect(v.result).toEqual({ winner: 'north', reason: 'left', plies: 0 })
})

test('leave closes the socket and ends the game', async () => {
  const { a, b } = await pair()
  a.send({ t: 'leave' })
  expect(await a.closed).toBe(4010)
  expect((await nextView(b, v => v.result !== null)).result!.reason).toBe('resign')
})

test('every change is stored', async () => {
  const { id, a, b, game, mover, waiter } = await pair()
  mover.send(moveFor(game, game.turn))
  const after = (await nextView(a, v => v.game!.plies === 1)).game!
  const t = await runInDurableObject(stub(id), (_room, state) => state.storage.get<Table>('table'))
  expect(t!.game!.plies).toBe(1)
  await evictDurableObject(stub(id))
  waiter.send(moveFor(after, after.turn))
  await nextView(b, v => v.game!.plies === 2)
})

test('leave mid-game stores the resign before the close handler runs', async () => {
  const { id, a, b } = await pair()
  a.send({ t: 'leave' })
  await a.closed
  expect((await nextView(b, v => v.result !== null)).result!.reason).toBe('resign')
  const t = await runInDurableObject(stub(id), (_, ctx) => ctx.storage.get<Table>('table'))
  expect(t!.phase).toBe('over')
  expect(t!.result!.reason).toBe('resign')
})

test('a failed create does not bring back a room removed meanwhile', async () => {
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('rollback'))
  await runInDurableObject(lobby, async (instance: Lobby, state) => {
    await state.storage.put('rooms', { old: { id: 'old', status: 'waiting' } })
    Object.assign(instance, {
      env: {
        ...env,
        ROOM: {
          idFromName: (n: string) => n,
          get: () => ({
            init: async () => {
              await instance.update('old', 'gone')
              throw new Error('init failed')
            },
          }),
        },
      },
    })
    await expect(instance.create({ id: 9, name: 'ฟ้า', avatar: '👧', look: CPU_LOOK }, false, false)).rejects.toThrow('init failed')
    expect(await state.storage.get('rooms')).toEqual({})
  })
})
