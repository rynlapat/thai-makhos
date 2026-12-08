import type { MeResponse, Profile, RegisterResponse } from '../../shared/protocol'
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
const LATER = 'makhos.later'

export class Session {
  profile = $state.raw<Profile | null>(null)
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
    this.#storage.remove(TOKEN)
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
}
