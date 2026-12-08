import { SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'
import type { RegisterResponse } from '../shared/protocol'

const base = 'https://x/api'

const register = (body: Record<string, unknown>) =>
  SELF.fetch(`${base}/players`, { method: 'POST', body: JSON.stringify(body) })

const named = (name: string) => register({ name, avatar: '🧒' })

test('register returns a token and the profile', async () => {
  const r = await named('มิว')
  expect(r.status).toBe(201)
  const body = (await r.json()) as RegisterResponse
  expect(body.token).toMatch(/^[0-9a-f]{64}$/)
  expect(body.profile).toEqual({ id: expect.any(Number), name: 'มิว', avatar: '🧒' })
  const me = await SELF.fetch(`${base}/me`, { headers: { authorization: `Bearer ${body.token}` } })
  expect(await me.json()).toEqual({ profile: body.profile })
  const anon = await SELF.fetch(`${base}/me`)
  expect(anon.status).toBe(401)
  expect(await anon.json()).toEqual({ error: 'unauthorized' })
})

test('names may repeat and are 1–16 letters', async () => {
  const a = (await (await named('มิว')).json()) as RegisterResponse
  const b = (await (await named('มิว')).json()) as RegisterResponse
  expect(a.profile.id).not.toBe(b.profile.id)
  for (const bad of ['', '   ', 'ก'.repeat(17), 'a\u0007b']) expect((await named(bad)).status).toBe(400)
  expect((await named('กี่'.repeat(16))).status).toBe(201)
  const trimmed = (await (await named('  ต้น  ')).json()) as RegisterResponse
  expect(trimmed.profile.name).toBe('ต้น')
})

test('avatar must come from the set', async () => {
  expect((await register({ name: 'มิว', avatar: '🦄' })).status).toBe(400)
  expect((await register({ name: 'มิว' })).status).toBe(400)
})

test('unknown api path is 404 and wrong method is 405', async () => {
  expect((await SELF.fetch(`${base}/nope`)).status).toBe(404)
  const r = await SELF.fetch(`${base}/players`)
  expect(r.status).toBe(405)
  expect(r.headers.get('allow')).toBe('POST')
})
