import type { Level } from '../../shared/ai'
import { DEFAULT_EQUIPPED, type Equipped } from '../../shared/catalog'
import type { GrantResponse, MeResponse, Profile, RegisterResponse, Wallet } from '../../shared/protocol'
import { api } from './api'

export interface KeyValue { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void }

export function browserStorage(open: () => Storage): KeyValue {
  const memory = new Map<string, string>()
  return {
    get(k) {
      try {
        return open().getItem(k)
      } catch {
        return memory.get(k) ?? null
      }
    },
    set(k, v) {
      try {
        open().setItem(k, v)
      } catch {
        memory.set(k, v)
      }
    },
    remove(k) {
      try {
        open().removeItem(k)
      } catch {
        memory.delete(k)
      }
    },
  }
}

const TOKEN = 'makhos.token'
const PROFILE = 'makhos.profile'
const WALLET = 'makhos.wallet'
const LATER = 'makhos.later'

export class Session {
  profile = $state.raw<Profile | null>(null)
  wallet = $state.raw<Wallet | null>(null)
  #token = $state.raw<string | null>(null)
  #later = $state.raw(false)
  #fetch: typeof fetch
  #storage: KeyValue

  constructor(opts: { fetch: typeof fetch; storage: KeyValue }) {
    this.#fetch = opts.fetch
    this.#storage = opts.storage
    this.#token = this.#storage.get(TOKEN)
    this.#later = this.#storage.get(LATER) !== null
    try {
      const p = JSON.parse(this.#storage.get(PROFILE) ?? 'null') as Profile | null
      this.profile = this.#token && p && typeof p.name === 'string' ? p : null
    } catch {
      this.#storage.remove(PROFILE)
    }
    try {
      const w = JSON.parse(this.#storage.get(WALLET) ?? 'null') as Wallet | null
      this.wallet = this.#token && w && typeof w.coins === 'number' ? w : null
    } catch {
      this.#storage.remove(WALLET)
    }
  }

  get equipped(): Equipped {
    return this.wallet?.equipped ?? DEFAULT_EQUIPPED
  }

  get token(): string | null {
    return this.#token
  }

  get needsName(): boolean {
    return !this.#token && !this.#later
  }

  skip(): void {
    this.#later = true
    this.#storage.set(LATER, '1')
  }

  forget(): void {
    this.#token = null
    this.profile = null
    this.wallet = null
    this.#storage.remove(TOKEN)
    this.#storage.remove(WALLET)
    this.#storage.remove(PROFILE)
  }

  async register(name: string, avatar: string): Promise<'ok' | 'invalid' | 'offline'> {
    const r = await api<RegisterResponse>(this.#fetch, '/api/players', { method: 'POST', body: JSON.stringify({ name, avatar }) })
    if (!r.ok) return r.status === 400 ? 'invalid' : 'offline'
    this.#token = r.data.token
    this.profile = r.data.profile
    this.#storage.set(TOKEN, r.data.token)
    this.#storage.set(PROFILE, JSON.stringify(r.data.profile))
    return 'ok'
  }

  async refresh(): Promise<void> {
    if (!this.#token) return
    const r = await api<MeResponse>(this.#fetch, '/api/me', {}, this.#token)
    if (r.ok) {
      this.profile = r.data.profile
      this.#storage.set(PROFILE, JSON.stringify(r.data.profile))
    } else if (r.status === 401) this.forget()
  }

  #setWallet(w: Wallet): void {
    this.wallet = w
    this.#storage.set(WALLET, JSON.stringify(w))
  }

  async loadWallet(): Promise<void> {
    if (!this.#token) return
    const r = await api<Wallet>(this.#fetch, '/api/wallet', {}, this.#token)
    if (r.ok) this.#setWallet(r.data)
    else if (r.status === 401) this.forget()
  }

  async checkIn(): Promise<number> {
    if (!this.#token) return 0
    const r = await api<GrantResponse>(this.#fetch, '/api/daily', { method: 'POST' }, this.#token)
    if (!r.ok) return 0
    await this.loadWallet()
    return r.data.granted
  }

  async reportCpuWin(level: Level): Promise<number | null> {
    if (!this.#token) return null
    const r = await api<GrantResponse>(this.#fetch, '/api/coins/cpu', { method: 'POST', body: JSON.stringify({ level }) }, this.#token)
    if (!r.ok) return null
    if (this.wallet) this.#setWallet({ ...this.wallet, coins: r.data.coins })
    return r.data.granted
  }

  async buy(item: string): Promise<'ok' | 'poor' | 'owned' | 'offline'> {
    const r = await api<Wallet>(this.#fetch, '/api/shop/buy', { method: 'POST', body: JSON.stringify({ item }) }, this.#token)
    if (r.ok) {
      this.#setWallet(r.data)
      return 'ok'
    }
    return r.status === 402 ? 'poor' : r.status === 409 ? 'owned' : 'offline'
  }

  async equip(change: Partial<Equipped>): Promise<'ok' | 'not_owned' | 'offline'> {
    const r = await api<Wallet>(this.#fetch, '/api/shop/equip', { method: 'POST', body: JSON.stringify(change) }, this.#token)
    if (r.ok) {
      this.#setWallet(r.data)
      return 'ok'
    }
    return r.status === 403 ? 'not_owned' : 'offline'
  }
}
