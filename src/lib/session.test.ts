import { expect, test } from 'vitest'
import type { Wallet } from '../../shared/protocol'
import { browserStorage, Session, type KeyValue } from './session.svelte'

const store = (): KeyValue & { m: Map<string, string> } => {
  const m = new Map<string, string>()
  return { m, get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}
const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch
const profile = { id: 1, name: 'มิว', avatar: '🧒' }

test('register stores the token and profile', async () => {
  const kv = store()
  const s = new Session({ fetch: reply(201, { token: 'tok', profile }), storage: kv })
  expect(await s.register('มิว', '🧒')).toBe('ok')
  expect(s.token).toBe('tok')
  expect(s.profile).toEqual(profile)
  expect(kv.get('makhos.token')).toBe('tok')
  expect(new Session({ fetch: reply(500, {}), storage: kv }).profile).toEqual(profile)
})

test('offline register reports offline and stores nothing', async () => {
  const kv = store()
  const s = new Session({ fetch: (async () => { throw new Error('x') }) as unknown as typeof fetch, storage: kv })
  expect(await s.register('มิว', '🧒')).toBe('offline')
  expect(kv.m.size).toBe(0)
  expect(await new Session({ fetch: reply(400, { error: 'invalid' }), storage: kv }).register('', '🧒')).toBe('invalid')
})

test('refresh forgets a rejected token', async () => {
  const kv = store()
  kv.set('makhos.token', 'old')
  kv.set('makhos.profile', JSON.stringify(profile))
  const s = new Session({ fetch: reply(401, { error: 'unauthorized' }), storage: kv })
  await s.refresh()
  expect(s.token).toBeNull()
  expect(s.profile).toBeNull()
  expect(kv.m.size).toBe(0)
})

test('needsName until registered or skipped', async () => {
  const s = new Session({ fetch: reply(201, { token: 't', profile }), storage: store() })
  expect(s.needsName).toBe(true)
  s.skip()
  expect(s.needsName).toBe(false)
  const r = new Session({ fetch: reply(201, { token: 't', profile }), storage: store() })
  await r.register('มิว', '🧒')
  expect(r.needsName).toBe(false)
})

test('refresh keeps the cache on failure and updates on success', async () => {
  const kv = store()
  kv.set('makhos.token', 'tok')
  kv.set('makhos.profile', JSON.stringify(profile))
  const boom = (async () => { throw new Error('x') }) as unknown as typeof fetch
  for (const f of [boom, reply(500, {})]) {
    const s = new Session({ fetch: f, storage: kv })
    await s.refresh()
    expect(s.token).toBe('tok')
    expect(s.profile).toEqual(profile)
  }
  const fresh = { ...profile, name: 'ใหม่' }
  const s = new Session({ fetch: reply(200, { profile: fresh }), storage: kv })
  await s.refresh()
  expect(s.profile).toEqual(fresh)
  expect(JSON.parse(kv.get('makhos.profile')!)).toEqual(fresh)
})

test('forget drops the token and profile but keeps the skip choice', async () => {
  const kv = store()
  const s = new Session({ fetch: reply(201, { token: 'tok', profile }), storage: kv })
  s.skip()
  await s.register('มิว', '🧒')
  s.forget()
  expect(s.token).toBeNull()
  expect(s.profile).toBeNull()
  expect([...kv.m.keys()]).toEqual(['makhos.later'])
})

test('browserStorage falls back to memory when storage is blocked', () => {
  const kv = browserStorage(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  expect(kv.get('k')).toBeNull()
  kv.set('k', 'v')
  expect(kv.get('k')).toBe('v')
  kv.remove('k')
  expect(kv.get('k')).toBeNull()
  expect(() => new Session({ fetch: reply(500, {}), storage: kv })).not.toThrow()
})

test('browserStorage uses the real storage when it works', () => {
  const m = new Map<string, string>()
  const real = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  const kv = browserStorage(() => real as unknown as Storage)
  kv.set('k', 'v')
  expect(m.get('k')).toBe('v')
  expect(kv.get('k')).toBe('v')
  kv.remove('k')
  expect(m.size).toBe(0)
})

const wallet: Wallet = { coins: 50, owned: ['piece:bottlecap:red'], equipped: { board: 'wood', piece: 'bottlecap', colour: 'red', effect: null } }
const boom = (async () => { throw new Error('x') }) as unknown as typeof fetch
const signedIn = (f: typeof fetch) => {
  const kv = store()
  kv.set('makhos.token', 'tok')
  return { kv, s: new Session({ fetch: f, storage: kv }) }
}

test('check-in returns the bonus and loads the wallet', async () => {
  const calls: string[] = []
  const f = (async (path: string) => {
    calls.push(path)
    return new Response(JSON.stringify(path === '/api/daily' ? { granted: 20, coins: 50 } : wallet))
  }) as unknown as typeof fetch
  const { s } = signedIn(f)
  expect(await s.checkIn()).toBe(20)
  expect(calls).toEqual(['/api/daily', '/api/wallet'])
  expect(s.wallet).toEqual(wallet)
})

test('cpu win while offline pays nothing', async () => {
  const { s } = signedIn(boom)
  expect(await s.reportCpuWin('hard')).toBeNull()
  expect(s.wallet).toBeNull()
})

test('cpu win without a name pays nothing', async () => {
  let n = 0
  const s = new Session({ fetch: (async () => { n++; return new Response('{}') }) as unknown as typeof fetch, storage: store() })
  expect(await s.reportCpuWin('easy')).toBeNull()
  expect(await s.checkIn()).toBe(0)
  expect(n).toBe(0)
})

test('cpu win adds the coins granted', async () => {
  const { s } = signedIn(reply(200, { granted: 15, coins: 65 }))
  s.wallet = wallet
  expect(await s.reportCpuWin('medium')).toBe(15)
  expect(s.wallet?.coins).toBe(65)
})

test('buy maps server answers', async () => {
  const { s } = signedIn(reply(402, { error: 'poor' }))
  expect(await s.buy('board:pastel')).toBe('poor')
  expect(await signedIn(reply(409, { error: 'owned' })).s.buy('board:pastel')).toBe('owned')
  expect(await signedIn(boom).s.buy('board:pastel')).toBe('offline')
  const ok = signedIn(reply(200, wallet))
  expect(await ok.s.buy('board:pastel')).toBe('ok')
  expect(ok.s.wallet).toEqual(wallet)
})

test('equip maps server answers', async () => {
  expect(await signedIn(reply(403, { error: 'not_owned' })).s.equip({ board: 'neon' })).toBe('not_owned')
  expect(await signedIn(boom).s.equip({ board: 'neon' })).toBe('offline')
  const ok = signedIn(reply(200, wallet))
  expect(await ok.s.equip({ colour: 'red' })).toBe('ok')
  expect(ok.s.wallet).toEqual(wallet)
})

test('equipped falls back to the defaults and survives a reload', async () => {
  const { kv, s } = signedIn(reply(200, wallet))
  expect(s.equipped).toEqual({ board: 'wood', piece: 'bottlecap', colour: 'green', effect: null })
  await s.loadWallet()
  expect(new Session({ fetch: boom, storage: kv }).equipped).toEqual(wallet.equipped)
  s.forget()
  expect(kv.m.size).toBe(0)
})
