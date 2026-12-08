import { DurableObject } from 'cloudflare:workers'
import { type CreateRoomResponse, newRoomId, type Profile, type RoomSummary } from '../shared/protocol'

export const lobbyOf = (env: Env) => env.LOBBY.get(env.LOBBY.idFromName('lobby'))

interface Entry extends RoomSummary {
  pin: string | null
  quick: boolean
  hostId: number
  status: 'waiting' | 'full'
  at: number
}

export class Lobby extends DurableObject<Env> {
  async create(host: Profile, locked: boolean, quick: boolean): Promise<CreateRoomResponse> {
    const rooms = await this.#rooms()
    const id = newRoomId()
    let pin: string | null = null
    if (locked) {
      const used = new Set(Object.values(rooms).map(e => e.pin))
      do pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0')
      while (used.has(pin))
    }
    rooms[id] = { id, host: host.name, avatar: host.avatar, locked, pin, quick, hostId: host.id, status: 'waiting', at: Date.now() }
    await this.ctx.storage.put('rooms', rooms)
    try {
      await this.env.ROOM.get(this.env.ROOM.idFromName(id)).init({ id, locked, pin, quick })
    } catch (e) {
      const latest = await this.#rooms()
      delete latest[id]
      await this.ctx.storage.put('rooms', latest)
      throw e
    }
    return { id, pin }
  }

  async list(): Promise<RoomSummary[]> {
    return Object.values(await this.#rooms())
      .filter(e => e.status === 'waiting' && !e.quick)
      .sort((a, b) => b.at - a.at)
      .slice(0, 50)
      .map(({ id, host, avatar, locked }) => ({ id, host, avatar, locked }))
  }

  async match(p: Profile): Promise<string> {
    const open = Object.values(await this.#rooms())
      .filter(e => e.status === 'waiting' && e.quick)
      .sort((a, b) => a.at - b.at)
    const found = open.find(e => e.hostId === p.id) ?? open[0]
    return found ? found.id : (await this.create(p, false, true)).id
  }

  async find(pin: string): Promise<string | null> {
    return Object.values(await this.#rooms()).find(e => e.status === 'waiting' && e.pin === pin)?.id ?? null
  }

  async update(id: string, status: 'waiting' | 'full' | 'gone'): Promise<void> {
    const rooms = await this.#rooms()
    if (!rooms[id]) return
    if (status === 'gone') delete rooms[id]
    else rooms[id].status = status
    await this.ctx.storage.put('rooms', rooms)
  }

  async #rooms(): Promise<Record<string, Entry>> {
    return (await this.ctx.storage.get<Record<string, Entry>>('rooms')) ?? {}
  }
}
