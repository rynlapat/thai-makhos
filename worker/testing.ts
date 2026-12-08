import { env, runInDurableObject, SELF } from 'cloudflare:test'
import { type ClientMsg, newRoomId, type RegisterResponse, type ServerMsg } from '../shared/protocol'
import type { GameState } from '../shared/rules'
import { hashToken } from './auth'
import type { RoomConfig, Table } from './table'

export interface TestSocket {
  ws: WebSocket
  send(m: ClientMsg | string): void
  next(t: ServerMsg['t'], pred?: (m: ServerMsg) => boolean): Promise<ServerMsg>
  closed: Promise<number>
}

export async function register(name: string): Promise<string> {
  const r = await SELF.fetch('https://x/api/players', { method: 'POST', body: JSON.stringify({ name, avatar: '🙂' }) })
  if (r.status !== 201) throw new Error(`register ${name} failed: ${r.status} ${await r.text()}`)
  return ((await r.json()) as RegisterResponse).token
}

export async function setCoins(token: string, coins: number): Promise<void> {
  await env.DB.prepare('UPDATE players SET coins = ? WHERE token_hash = ?').bind(coins, await hashToken(token)).run()
}

export async function playerId(token: string): Promise<number> {
  return (await env.DB.prepare('SELECT id FROM players WHERE token_hash = ?').bind(await hashToken(token)).first<number>('id'))!
}

export async function makeRoom(cfg: Partial<RoomConfig> = {}): Promise<string> {
  const id = newRoomId()
  await env.ROOM.get(env.ROOM.idFromName(id)).init({ id, locked: false, pin: null, quick: false, ...cfg })
  return id
}

export async function setGame(id: string, game: GameState): Promise<void> {
  await runInDurableObject(env.ROOM.get(env.ROOM.idFromName(id)), async (_room, state) => {
    const t = (await state.storage.get<Table>('table'))!
    t.game = game
    await state.storage.put('table', t)
  })
}

export async function connect(id: string, token: string, pin?: string): Promise<TestSocket> {
  const q = new URLSearchParams(pin === undefined ? { token } : { token, pin })
  const r = await SELF.fetch(`https://x/api/rooms/${id}/ws?${q}`, { headers: { upgrade: 'websocket' } })
  const ws = r.webSocket
  if (!ws) throw new Error(`no websocket, status ${r.status}`)
  ws.accept()
  const inbox: ServerMsg[] = []
  const waiters = new Set<() => void>()
  ws.addEventListener('message', e => {
    inbox.push(JSON.parse(e.data as string))
    for (const w of waiters) w()
  })
  const closed = new Promise<number>(resolve => ws.addEventListener('close', e => resolve(e.code)))
  const next = (t: ServerMsg['t'], pred: (m: ServerMsg) => boolean = () => true) =>
    new Promise<ServerMsg>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(check)
        reject(new Error(`no ${t} message within 2 s`))
      }, 2000)
      function check() {
        const i = inbox.findIndex(m => m.t === t && pred(m))
        if (i < 0) return
        const m = inbox[i]
        for (let j = i; j >= 0; j--) if (inbox[j].t === t) inbox.splice(j, 1)
        waiters.delete(check)
        clearTimeout(timer)
        resolve(m)
      }
      waiters.add(check)
      check()
    })
  return { ws, send: m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), next, closed }
}
