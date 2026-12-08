import { DurableObject } from 'cloudflare:workers'
import { other, type Side } from '../shared/board'
import { thaiDay } from '../shared/coins'
import { CLOSE, parseClient, type Profile, type ServerMsg } from '../shared/protocol'
import { lobbyOf } from './lobby'
import { act, drop, expire, lobbyStatus, newTable, type RoomConfig, seat, type Table, viewFor, wakeAt } from './table'
import { settle } from './wallet'

interface Attachment { id: number; side: Side }

export function refuse(code: number): Response {
  const { 0: client, 1: server } = new WebSocketPair()
  server.accept()
  server.close(code)
  return new Response(null, { status: 101, webSocket: client })
}

const idOf = (ws: WebSocket) => (ws.deserializeAttachment() as Attachment).id

export class Room extends DurableObject<Env> {
  #lastStatus: string | null = null

  async init(cfg: RoomConfig): Promise<void> {
    const t = newTable(cfg, Date.now())
    await this.ctx.storage.put('table', t)
    await this.ctx.storage.setAlarm(wakeAt(t)!)
  }

  async fetch(req: Request): Promise<Response> {
    const t = await this.#load()
    if (!t) return refuse(CLOSE.notFound)
    const profile = JSON.parse(decodeURIComponent(req.headers.get('x-profile')!)) as Profile
    const pin = new URL(req.url).searchParams.get('pin')
    if (t.locked && !t.seats.some(s => s.id === profile.id) && pin !== t.pin) return refuse(CLOSE.wrongPin)
    const side = seat(t, profile, Date.now(), Math.random)
    if (side === 'full') return refuse(CLOSE.full)
    const tag = String(profile.id)
    const older = this.ctx.getWebSockets(tag)
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server, [tag])
    server.serializeAttachment({ id: profile.id, side } satisfies Attachment)
    for (const ws of older) ws.close(CLOSE.replaced)
    await this.#commit(t)
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string') return
    const msg = parseClient(raw)
    if (!msg) return
    const t = await this.#load()
    const me = t?.seats.find(s => s.id === idOf(ws))
    if (!t || !me) return
    const foe = t.seats.find(s => s.side === other(me.side))
    const r = act(t, me.side, msg, Date.now(), Math.random)
    if (r.error) this.#send(ws, { t: 'error', code: r.error })
    if (r.relay && foe) for (const o of this.ctx.getWebSockets(String(foe.id))) this.#send(o, r.relay)
    if (r.changed) await this.#commit(t)
    if (msg.t === 'leave') ws.close(CLOSE.left)
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const t = await this.#load()
    const id = idOf(ws)
    const me = t?.seats.find(s => s.id === id)
    if (!t || !me) return
    if (this.ctx.getWebSockets(String(id)).some(o => o !== ws && o.readyState === WebSocket.OPEN)) return
    drop(t, me.side, Date.now())
    await this.#commit(t)
  }

  async alarm(): Promise<void> {
    const t = await this.#load()
    if (!t) return
    expire(t, Date.now())
    await this.#commit(t)
  }

  #load(): Promise<Table | undefined> {
    return this.ctx.storage.get<Table>('table')
  }

  #send(ws: WebSocket, m: ServerMsg): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m))
  }

  async #commit(t: Table): Promise<void> {
    if (t.result && t.award == null) {
      await this.ctx.blockConcurrencyWhile(async () => {
        t.award = {}
        await this.ctx.storage.put('table', t)
        await this.ctx.storage.sync()
        t.award = await settle(this.env.DB, t, thaiDay(Date.now()))
        await this.ctx.storage.put('table', t)
      })
    }
    const status = lobbyStatus(t)
    const tell = async () => {
      if (status === this.#lastStatus) return
      await lobbyOf(this.env).update(t.id, status)
      this.#lastStatus = status
    }
    if (status === 'gone') {
      await this.ctx.blockConcurrencyWhile(async () => {
        await tell()
        await this.ctx.storage.deleteAll()
        await this.ctx.storage.deleteAlarm()
      })
    } else {
      await this.ctx.storage.put('table', t)
      const at = wakeAt(t)
      if (at === null) await this.ctx.storage.deleteAlarm()
      else await this.ctx.storage.setAlarm(at)
      const now = Date.now()
      for (const ws of this.ctx.getWebSockets()) {
        const s = t.seats.find(x => x.id === idOf(ws))
        if (s) this.#send(ws, { t: 'view', view: viewFor(t, s.side, now) })
      }
      await tell()
    }
  }
}
