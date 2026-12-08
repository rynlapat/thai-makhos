import { expect, test } from 'vitest'
import { Session, type KeyValue } from './session.svelte'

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
