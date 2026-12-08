import { boardItem, canEquip, effectItem, type Equipped, itemPrice, pieceItem } from '../shared/catalog'
import type { Side } from '../shared/board'
import { DAILY_CAP, type GrantKind, MIN_PLIES, onlineAward } from '../shared/coins'
import type { Award, GrantResponse, Wallet } from '../shared/protocol'
import type { Seat, Table } from './table'

function grantSteps(db: D1Database, playerId: number, kind: GrantKind, amount: number, day: string): D1PreparedStatement[] {
  const key = [playerId, day, kind]
  const all = [...key, amount, DAILY_CAP[kind]]
  return [
    db.prepare('INSERT INTO daily (player_id, day, kind, amount) VALUES (?1, ?2, ?3, 0) ON CONFLICT DO NOTHING').bind(...key),
    db.prepare('SELECT amount FROM daily WHERE player_id = ?1 AND day = ?2 AND kind = ?3').bind(...key),
    db.prepare('UPDATE players SET coins = coins + (SELECT MIN(?4, ?5 - amount) FROM daily WHERE player_id = ?1 AND day = ?2 AND kind = ?3) WHERE id = ?1 RETURNING coins').bind(...all),
    db.prepare('UPDATE daily SET amount = MIN(?5, amount + ?4) WHERE player_id = ?1 AND day = ?2 AND kind = ?3 RETURNING amount').bind(...all),
  ]
}

function granted(rs: D1Result<Record<string, number>>[]): GrantResponse {
  const [, before, player, after] = rs
  return { granted: after.results[0].amount - before.results[0].amount, coins: player.results[0].coins }
}

export async function grant(db: D1Database, playerId: number, kind: GrantKind, amount: number, day: string): Promise<GrantResponse> {
  return granted(await db.batch<Record<string, number>>(grantSteps(db, playerId, kind, amount, day)))
}

export async function settle(db: D1Database, t: Table, day: string): Promise<Partial<Record<Side, Award>>> {
  const award: Partial<Record<Side, Award>> = {}
  const paid: { s: Seat; amount: number }[] = []
  for (const s of t.seats) {
    const amount = onlineAward(t.result!, s.side)
    if (t.result!.plies < MIN_PLIES) award[s.side] = { coins: 0, why: 'short' }
    else if (amount === 0) award[s.side] = { coins: 0, why: 'none' }
    else paid.push({ s, amount })
  }
  if (paid.length === 0) return award
  const steps = paid.map(({ s, amount }) => grantSteps(db, s.id, 'online', amount, day))
  const rs = await db.batch<Record<string, number>>(steps.flat())
  const n = steps[0].length
  paid.forEach(({ s, amount }, i) => {
    const coins = granted(rs.slice(i * n, i * n + n)).granted
    award[s.side] = { coins, why: coins < amount ? 'capped' : 'ok' }
  })
  return award
}

export async function getWallet(db: D1Database, playerId: number): Promise<Wallet> {
  const [player, owned] = await db.batch([
    db.prepare('SELECT coins, equipped FROM players WHERE id = ?').bind(playerId),
    db.prepare('SELECT item FROM owned WHERE player_id = ? ORDER BY item').bind(playerId),
  ])
  const p = player.results[0] as { coins: number; equipped: string }
  return { coins: p.coins, owned: (owned.results as { item: string }[]).map((r) => r.item), equipped: JSON.parse(p.equipped) }
}

export async function buy(db: D1Database, playerId: number, item: string): Promise<'ok' | 'poor' | 'owned' | 'unknown'> {
  const price = itemPrice(item)
  if (!price) return 'unknown'
  try {
    await db.batch([
      db.prepare('INSERT INTO owned (player_id, item) VALUES (?, ?)').bind(playerId, item),
      db.prepare('UPDATE players SET coins = coins - ? WHERE id = ?').bind(price, playerId),
    ])
    return 'ok'
  } catch (e) {
    const message = String(e)
    if (message.includes('UNIQUE constraint failed')) return 'owned'
    if (message.includes('CHECK constraint failed')) return 'poor'
    throw e
  }
}

export async function equip(db: D1Database, playerId: number, change: Partial<Equipped>): Promise<'ok' | 'not_owned' | 'unknown'> {
  const w = await getWallet(db, playerId)
  const { board, piece, colour, effect } = { ...w.equipped, ...change }
  const next: Equipped = { board, piece, colour, effect }
  const parts = [boardItem(board), pieceItem(piece, colour), ...(effect === null ? [] : [effectItem(effect)])]
  if (parts.some((i) => itemPrice(i) === null)) return 'unknown'
  if (!canEquip(w.owned, next)) return 'not_owned'
  await db.prepare('UPDATE players SET equipped = ? WHERE id = ?').bind(JSON.stringify(next), playerId).run()
  return 'ok'
}
