import { env, runDurableObjectAlarm, runInDurableObject, SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'
import { sq } from '../shared/board'
import { thaiDay } from '../shared/coins'
import { AWAY_MS, type RoomView, type ServerMsg, type Wallet } from '../shared/protocol'
import { newGame } from '../shared/rules'
import { stateFrom } from '../shared/testing'
import type { Room } from './room'
import type { Table } from './table'
import { connect, makeRoom, playerId, register, setGame, type TestSocket } from './testing'

const viewOf = (m: ServerMsg) => (m as Extract<ServerMsg, { t: 'view' }>).view
const nextView = async (s: TestSocket, pred: (v: RoomView) => boolean = () => true) =>
  viewOf(await s.next('view', m => pred(viewOf(m))))
const ended = (s: TestSocket) => nextView(s, v => v.result !== null)
const played = (plies: number) => ({ ...newGame('south'), plies })
const coins = async (token: string) =>
  ((await (await SELF.fetch('https://x/api/wallet', { headers: { authorization: `Bearer ${token}` } })).json()) as Wallet).coins

const stub = (id: string) => env.ROOM.get(env.ROOM.idFromName(id))

async function loseReplyOnce(id: string) {
  await runInDurableObject(stub(id), (room: Room) => {
    const r = room as unknown as { env: Env }
    const db = r.env.DB
    const batch: D1Database['batch'] = async (steps) => {
      await db.batch(steps)
      throw new Error('D1 reply lost')
    }
    r.env = { ...r.env, DB: new Proxy(db, { get: (o, k) => (k === 'batch' ? batch : Reflect.get(o, k).bind(o)) }) }
  })
}

async function pair(tokenB?: string) {
  const id = await makeRoom()
  const tokenA = await register('มิว')
  tokenB ??= await register('ต้น')
  const a = await connect(id, tokenA)
  await nextView(a)
  const b = await connect(id, tokenB)
  const va = await nextView(a, v => v.phase === 'playing')
  await nextView(b, v => v.phase === 'playing')
  return { id, a, b, tokenA, tokenB, va }
}

test('a win by resignation after 10 plies pays the winner 30 and the loser nothing', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(10))
  b.send({ t: 'resign' })
  expect((await ended(a)).award).toEqual({ coins: 30, why: 'ok' })
  expect((await ended(b)).award).toEqual({ coins: 0, why: 'none' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([30, 0])
})

test('a win by the 60 s disconnect after 10 plies pays the remaining player 30', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(10))
  a.ws.close(1000)
  await nextView(b, v => v.players.south!.online === false)
  await runInDurableObject(stub(id), async (_room, state) => {
    const t = (await state.storage.get<Table>('table'))!
    const south = t.seats.find(s => s.side === 'south')!
    south.awaySince = south.awaySince! - AWAY_MS
    await state.storage.put('table', t)
  })
  expect(await runDurableObjectAlarm(stub(id))).toBe(true)
  const v = await ended(b)
  expect(v.result).toEqual({ winner: 'north', reason: 'left', plies: 10 })
  expect(v.award).toEqual({ coins: 30, why: 'ok' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([0, 30])
})

test('losing by the rules pays 10', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  const rows = ['........', '........', '........', '....n...', '...s....', '........', '........', '........']
  await setGame(id, { ...stateFrom(rows), plies: 12 })
  a.send({ t: 'move', from: sq(4, 3), path: [sq(2, 5)] })
  const va = await ended(a)
  expect(va.result).toEqual({ winner: 'south', reason: 'rules', plies: 13 })
  expect(va.award).toEqual({ coins: 30, why: 'ok' })
  expect((await ended(b)).award).toEqual({ coins: 10, why: 'ok' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([30, 10])
})

test('an agreed draw pays 15 each', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(10))
  a.send({ t: 'offer-draw' })
  await nextView(b, v => v.drawOffer === 'south')
  b.send({ t: 'answer-draw', accept: true })
  expect((await ended(a)).award).toEqual({ coins: 15, why: 'ok' })
  expect((await ended(b)).award).toEqual({ coins: 15, why: 'ok' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([15, 15])
})

test('a game under 10 plies pays nobody', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(3))
  b.send({ t: 'resign' })
  expect((await ended(a)).award).toEqual({ coins: 0, why: 'short' })
  expect((await ended(b)).award).toEqual({ coins: 0, why: 'short' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([0, 0])
})

test('online coins respect the daily cap', async () => {
  const { id, a, b, tokenA } = await pair()
  await env.DB.prepare("INSERT INTO daily (player_id, day, kind, amount) VALUES (?, ?, 'online', 290)")
    .bind(await playerId(tokenA), thaiDay(Date.now()))
    .run()
  await setGame(id, played(10))
  b.send({ t: 'resign' })
  expect((await ended(a)).award).toEqual({ coins: 10, why: 'capped' })
  expect(await coins(tokenA)).toBe(10)
})

test('chatting after the game does not pay twice', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(10))
  b.send({ t: 'resign' })
  await ended(a)
  await ended(b)
  a.send({ t: 'chat', text: 'เก่งจัง' })
  await nextView(b, v => v.chat.length === 1)
  b.send({ t: 'rematch' })
  expect((await nextView(a, v => v.rematch.length === 1)).award).toEqual({ coins: 30, why: 'ok' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([30, 0])
  a.send({ t: 'rematch' })
  expect((await nextView(a, v => v.phase === 'playing')).award).toBeNull()
  expect((await nextView(b, v => v.phase === 'playing')).award).toBeNull()
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([30, 0])
})

test("players see each other's looks", async () => {
  const tokenB = await register('ต้น')
  const look = { board: 'wood', piece: 'cat', colour: 'orange', effect: null }
  await env.DB.prepare('UPDATE players SET equipped = ? WHERE id = ?').bind(JSON.stringify(look), await playerId(tokenB)).run()
  const { va: v } = await pair(tokenB)
  expect(v.players.north!.look).toEqual({ piece: 'cat', colour: 'orange', effect: null })
  expect(v.players.south!.look).toEqual({ piece: 'bottlecap', colour: 'green', effect: null })
})

test('a second round pays again', async () => {
  const { id, a, b, tokenA, tokenB } = await pair()
  await setGame(id, played(10))
  b.send({ t: 'resign' })
  await ended(a)
  a.send({ t: 'rematch' })
  b.send({ t: 'rematch' })
  await nextView(a, v => v.phase === 'playing')
  await nextView(b, v => v.phase === 'playing')
  await setGame(id, played(10))
  a.send({ t: 'resign' })
  expect((await ended(b)).award).toEqual({ coins: 30, why: 'ok' })
  expect((await ended(a)).award).toEqual({ coins: 0, why: 'none' })
  expect([await coins(tokenA), await coins(tokenB)]).toEqual([30, 30])
})

test('a lost D1 reply keeps the result and never pays twice', async () => {
  const { id, b, tokenA } = await pair()
  await setGame(id, played(10))
  await loseReplyOnce(id)
  b.send({ t: 'resign' })
  await b.closed
  const t = await runInDurableObject(stub(id), (_, ctx) => ctx.storage.get<Table>('table'))
  expect([t!.phase, t!.result, t!.award]).toEqual(['over', { winner: 'south', reason: 'resign', plies: 10 }, {}])
  const a2 = await connect(id, tokenA)
  const v = await nextView(a2)
  expect([v.phase, v.award]).toEqual(['over', null])
  a2.send({ t: 'chat', text: 'เก่งจัง' })
  await nextView(a2, v => v.chat.length === 1)
  expect(await coins(tokenA)).toBe(30)
})
