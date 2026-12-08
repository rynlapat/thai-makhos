import { SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'
import type { CreateRoomResponse, RegisterResponse, RoomsResponse } from '../shared/protocol'
import type { GrantResponse, Wallet } from '../shared/protocol'
import { connect, register as signup, setCoins } from './testing'

const base = 'https://x/api'

const register = (body: Record<string, unknown>) =>
  SELF.fetch(`${base}/players`, { method: 'POST', body: JSON.stringify(body) })

const named = (name: string) => register({ name, avatar: '🧒' })

test('register returns a token and the profile', async () => {
  const r = await named('มิว')
  expect(r.status).toBe(201)
  const body = (await r.json()) as RegisterResponse
  expect(body.token).toMatch(/^[0-9a-f]{64}$/)
  expect(body.profile).toEqual({ id: expect.any(Number), name: 'มิว', avatar: '🧒', look: { piece: 'bottlecap', colour: 'green', effect: null } })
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

const authz = (token: string) => ({ authorization: `Bearer ${token}` })
const post = (path: string, token: string, data: unknown = {}) =>
  SELF.fetch(`${base}${path}`, { method: 'POST', headers: authz(token), body: JSON.stringify(data) })
const create = async (token: string, locked: boolean) => (await (await post('/rooms', token, { locked })).json()) as CreateRoomResponse
const listed = async (token: string) => ((await (await SELF.fetch(`${base}/rooms`, { headers: authz(token) })).json()) as RoomsResponse).rooms
const matched = async (token: string) => ((await (await post('/match', token)).json()) as { id: string }).id

test('create lists open and locked rooms and hides pins', async () => {
  const a = await signup('เอ')
  const b = await signup('บี')
  const open = await create(a, false)
  const locked = await create(b, true)
  expect(open.pin).toBeNull()
  expect(locked.pin).toMatch(/^\d{4}$/)
  const r = await SELF.fetch(`${base}/rooms`)
  const text = await r.text()
  const rooms = (JSON.parse(text) as RoomsResponse).rooms
  expect(rooms).toContainEqual({ id: open.id, host: 'เอ', avatar: '🙂', locked: false })
  expect(rooms).toContainEqual({ id: locked.id, host: 'บี', avatar: '🙂', locked: true })
  expect(text).not.toContain(locked.pin!)
})

test('find a locked room by pin', async () => {
  const a = await signup('เอ')
  const locked = await create(a, true)
  const ok = await post('/rooms/find', a, { pin: locked.pin })
  expect(await ok.json()).toEqual({ id: locked.id })
  const other = locked.pin === '0000' ? '1111' : '0000'
  const miss = await post('/rooms/find', a, { pin: other })
  expect(miss.status).toBe(404)
  expect(await miss.json()).toEqual({ error: 'not_found' })
  expect((await post('/rooms/find', a, { pin: '12a4' })).status).toBe(400)
})

test('quick match pairs two players and never a player with themself', async () => {
  const [a, b, c] = [await signup('เอ'), await signup('บี'), await signup('ซี')]
  const id1 = await matched(a)
  expect(await matched(a)).toBe(id1)
  expect(await matched(b)).toBe(id1)
  expect((await listed(a)).some(r => r.id === id1)).toBe(false)
  const sa = await connect(id1, a)
  const sb = await connect(id1, b)
  await sa.next('view')
  await sb.next('view')
  expect(await matched(c)).not.toBe(id1)
})

test('room leaves the list when it fills and when it empties', async () => {
  const [a, b] = [await signup('เอ'), await signup('บี')]
  const { id } = await create(a, false)
  const sa = await connect(id, a)
  await sa.next('view')
  expect((await listed(a)).some(r => r.id === id)).toBe(true)
  const sb = await connect(id, b)
  await sb.next('view')
  expect((await listed(a)).some(r => r.id === id)).toBe(false)
  sa.send({ t: 'leave' })
  sb.send({ t: 'leave' })
  await sa.closed
  await sb.closed
  const again = await connect(id, a)
  expect(await again.closed).toBe(4004)
})

test('a room whose host leaves alone leaves the lobby', async () => {
  const a = await signup('เอ')
  const open = await create(a, false)
  const locked = await create(a, true)
  for (const r of [open, locked]) {
    const s = await connect(r.id, a, r.pin ?? undefined)
    await s.next('view')
    s.send({ t: 'leave' })
    await s.closed
  }
  expect((await listed(a)).some(r => r.id === open.id || r.id === locked.id)).toBe(false)
  expect((await post('/rooms/find', a, { pin: locked.pin })).status).toBe(404)
})

test('rooms need a player', async () => {
  expect((await SELF.fetch(`${base}/rooms`, { method: 'POST', body: '{"locked":false}' })).status).toBe(401)
  expect((await SELF.fetch(`${base}/match`, { method: 'POST' })).status).toBe(401)
})

const call = (token: string | null, path: string, body?: unknown) =>
  SELF.fetch(`${base}${path}`, {
    method: path === '/wallet' ? 'GET' : 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body === undefined || path === '/wallet' ? undefined : JSON.stringify(body),
  })

test('wallet routes need a player', async () => {
  for (const path of ['/wallet', '/daily', '/coins/cpu', '/shop/buy', '/shop/equip']) expect((await call(null, path, path === '/wallet' ? undefined : {})).status).toBe(401)
})

test('daily bonus once', async () => {
  const token = await signup('มิว')
  expect(await (await call(token, '/daily')).json()).toEqual({ granted: 20, coins: 20 })
  expect(((await (await call(token, '/daily')).json()) as GrantResponse).granted).toBe(0)
})

test('computer wins pay by level', async () => {
  const token = await signup('มิว')
  for (const [level, granted] of [['easy', 5], ['medium', 15], ['hard', 40]] as const) {
    expect(((await (await call(token, '/coins/cpu', { level })).json()) as GrantResponse).granted).toBe(granted)
  }
  expect((await call(token, '/coins/cpu', { level: 'god' })).status).toBe(400)
})

test('buy and equip over http', async () => {
  const token = await signup('มิว')
  await setCoins(token, 600)
  const bought = await call(token, '/shop/buy', { item: 'effect:fire' })
  expect(bought.status).toBe(200)
  expect(await bought.json()).toMatchObject({ owned: ['effect:fire'], coins: 0 })
  expect((await call(token, '/shop/buy', { item: 'effect:fire' })).status).toBe(409)
  const poor = await call(token, '/shop/buy', { item: 'board:marble' })
  expect(poor.status).toBe(402)
  expect(await poor.json()).toEqual({ error: 'poor' })
  expect((await call(token, '/shop/buy', { item: 'board:nope' })).status).toBe(400)
  const equipped = await call(token, '/shop/equip', { effect: 'fire' })
  expect(equipped.status).toBe(200)
  expect(((await equipped.json()) as Wallet).equipped.effect).toBe('fire')
  expect((await call(token, '/shop/equip', { board: 'neon' })).status).toBe(403)
  expect((await call(token, '/shop/equip', { board: 'nope' })).status).toBe(400)
  expect(((await (await call(token, '/wallet')).json()) as Wallet).coins).toBe(0)
})

test('buying an owned item with no coins says owned, not poor', async () => {
  const token = await signup('มิว')
  await setCoins(token, 500)
  expect((await call(token, '/shop/buy', { item: 'board:marble' })).status).toBe(200)
  await setCoins(token, 0)
  const again = await call(token, '/shop/buy', { item: 'board:marble' })
  expect(again.status).toBe(409)
  expect(await again.json()).toEqual({ error: 'owned' })
})
