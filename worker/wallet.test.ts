import { env, SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'
import { DEFAULT_EQUIPPED } from '../shared/catalog'
import type { MeResponse } from '../shared/protocol'
import { playerId, register, setCoins } from './testing'
import { buy, equip, getWallet, grant } from './wallet'

const day = '2026-12-09'

async function player(coins = 0) {
  const token = await register('มิว')
  await setCoins(token, coins)
  return { token, id: await playerId(token) }
}

const granted = async (id: number, kind: 'cpu' | 'online' | 'bonus', amount: number, d = day) =>
  (await grant(env.DB, id, kind, amount, d)).granted

test('new players start with nothing and the defaults', async () => {
  const { token, id } = await player()
  expect(await getWallet(env.DB, id)).toEqual({ coins: 0, owned: [], equipped: DEFAULT_EQUIPPED })
  const me = (await (await SELF.fetch('https://x/api/me', { headers: { authorization: `Bearer ${token}` } })).json()) as MeResponse
  expect(me.profile.look).toEqual({ piece: 'bottlecap', colour: 'green', effect: null })
})

test('computer coins stop at 100 a day', async () => {
  const { id } = await player()
  expect([await granted(id, 'cpu', 40), await granted(id, 'cpu', 40), await granted(id, 'cpu', 40), await granted(id, 'cpu', 40)]).toEqual([40, 40, 20, 0])
  expect((await getWallet(env.DB, id)).coins).toBe(100)
})

test('online coins stop at 300 a day', async () => {
  const { id } = await player()
  let total = 0
  for (let i = 0; i < 10; i++) total += await granted(id, 'online', 30)
  expect(total).toBe(300)
  expect(await granted(id, 'online', 30)).toBe(0)
  const other = await player()
  for (let i = 0; i < 29; i++) await granted(other.id, 'online', 10)
  expect(await granted(other.id, 'online', 30)).toBe(10)
  expect(await grant(env.DB, other.id, 'online', 30, day)).toEqual({ granted: 0, coins: 300 })
})

test('daily bonus pays once a day and is outside the caps', async () => {
  const { id } = await player()
  for (let i = 0; i < 3; i++) await granted(id, 'cpu', 40)
  expect(await granted(id, 'bonus', 20)).toBe(20)
  expect(await granted(id, 'bonus', 20)).toBe(0)
  expect((await getWallet(env.DB, id)).coins).toBe(120)
})

test('caps reset on a new Thai day', async () => {
  const { id } = await player()
  for (let i = 0; i < 3; i++) await granted(id, 'cpu', 40)
  expect(await granted(id, 'cpu', 40)).toBe(0)
  expect(await granted(id, 'cpu', 40, '2026-12-10')).toBe(40)
})

test('buy without enough coins is rejected and changes nothing', async () => {
  const { id } = await player(100)
  expect(await buy(env.DB, id, 'board:marble')).toBe('poor')
  expect(await getWallet(env.DB, id)).toMatchObject({ coins: 100, owned: [] })
})

test('buying the same item twice charges once', async () => {
  const { id } = await player(1000)
  expect(await buy(env.DB, id, 'board:marble')).toBe('ok')
  expect(await buy(env.DB, id, 'board:marble')).toBe('owned')
  expect(await getWallet(env.DB, id)).toMatchObject({ coins: 500, owned: ['board:marble'] })
})

test('two buys that together cost more than the balance: one is refused', async () => {
  const { id } = await player(600)
  const results = await Promise.all([buy(env.DB, id, 'board:marble'), buy(env.DB, id, 'board:bamboo')])
  expect([...results].sort()).toEqual(['ok', 'poor'])
  const w = await getWallet(env.DB, id)
  expect([100, 200]).toContain(w.coins)
  expect(w.owned).toHaveLength(1)
})

test('free and unknown items cannot be bought', async () => {
  const { id } = await player(1000)
  expect(await buy(env.DB, id, 'board:wood')).toBe('unknown')
  expect(await buy(env.DB, id, 'board:nope')).toBe('unknown')
  expect(await buy(env.DB, id, 'board:neon:x')).toBe('unknown')
  expect(await getWallet(env.DB, id)).toMatchObject({ coins: 1000, owned: [] })
})

test('equip needs owned parts', async () => {
  const { id } = await player(1000)
  expect(await equip(env.DB, id, { board: 'neon' })).toBe('not_owned')
  expect(await buy(env.DB, id, 'board:neon')).toBe('ok')
  expect(await equip(env.DB, id, { board: 'neon' })).toBe('ok')
  expect(await equip(env.DB, id, { piece: 'cat' })).toBe('unknown')
  expect(await equip(env.DB, id, { piece: 'cat', colour: 'orange' })).toBe('not_owned')
  expect(await equip(env.DB, id, { effect: null })).toBe('ok')
  expect((await getWallet(env.DB, id)).equipped).toEqual({ ...DEFAULT_EQUIPPED, board: 'neon' })
})
