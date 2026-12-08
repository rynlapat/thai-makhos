import { expect, test } from 'vitest'
import { sq } from '../shared/board'
import { AWAY_MS, CHAT_KEEP, type ClientMsg, IDLE_CLAIM_MS } from '../shared/protocol'
import { stateFrom } from '../shared/testing'
import { act, drop, expire, lobbyStatus, newTable, seat, viewFor, wakeAt } from './table'

const look = { piece: 'bottlecap', colour: 'green', effect: null } as const
const A = { id: 1, name: 'มิว', avatar: '🧒', look }
const B = { id: 2, name: 'ต้น', avatar: '🧔', look }
const C = { id: 3, name: 'ฟ้า', avatar: '👧', look }
const cfg = { id: 'abcd2345', locked: false, pin: null, quick: false }
const rng = () => 0.1

function started() {
  const t = newTable(cfg, 0)
  seat(t, A, 0, rng)
  seat(t, B, 0, rng)
  return t
}

const first: ClientMsg = { t: 'move', from: sq(6, 1), path: [sq(5, 0)] }
const rows = ['........', '........', '........', '....n...', '...s....', '........', '........', '........']

test('first player waits, second starts the game', () => {
  const t = newTable(cfg, 0)
  expect(seat(t, A, 0, rng)).toBe('south')
  expect([t.phase, lobbyStatus(t)]).toEqual(['waiting', 'waiting'])
  expect(seat(t, B, 0, rng)).toBe('north')
  expect([t.phase, t.game!.plies, t.game!.turn, lobbyStatus(t)]).toEqual(['playing', 0, 'south', 'full'])
})

test('third player is refused but a seated player may return', () => {
  const t = started()
  expect(seat(t, C, 0, rng)).toBe('full')
  expect(seat(t, A, 0, rng)).toBe('south')
})

test('legal move is applied', () => {
  const t = started()
  expect(act(t, 'south', first, 1000, rng)).toEqual({ changed: true })
  expect([t.game!.plies, t.game!.turn, t.lastMove!.from, t.turnSince]).toEqual([1, 'north', sq(6, 1), 1000])
})

test('server rejects an illegal move', () => {
  const t = started()
  expect(act(t, 'south', { t: 'move', from: sq(6, 1), path: [sq(4, 1)] }, 1000, rng)).toEqual({ changed: false, error: 'illegal' })
  expect(t.game!.plies).toBe(0)
})

test('server rejects a move from the player whose turn it is not', () => {
  const t = started()
  expect(act(t, 'north', { t: 'move', from: sq(1, 0), path: [sq(2, 1)] }, 1000, rng)).toEqual({ changed: false, error: 'not_your_turn' })
})

test('same move twice is rejected the second time', () => {
  const t = started()
  act(t, 'south', first, 1000, rng)
  expect(act(t, 'south', first, 1001, rng).error).toBe('not_your_turn')
  expect(t.game!.plies).toBe(1)
})

test('forced capture must be taken', () => {
  const t = started()
  t.game = stateFrom(rows)
  expect(act(t, 'south', { t: 'move', from: sq(4, 3), path: [sq(3, 2)] }, 1, rng).error).toBe('illegal')
  expect(act(t, 'south', { t: 'move', from: sq(4, 3), path: [sq(2, 5)] }, 1, rng).changed).toBe(true)
})

test('winning move ends the game by the rules', () => {
  const t = started()
  t.game = stateFrom(rows)
  act(t, 'south', { t: 'move', from: sq(4, 3), path: [sq(2, 5)] }, 1, rng)
  expect(t.result).toEqual({ winner: 'south', reason: 'rules', plies: 1 })
  expect(t.phase).toBe('over')
  expect(act(t, 'north', first, 2, rng).error).toBe('not_now')
})

test('resign gives the other side the win', () => {
  const t = started()
  act(t, 'north', { t: 'resign' }, 1, rng)
  expect(t.result).toEqual({ winner: 'south', reason: 'resign', plies: 0 })
})

test('draw offer can be accepted or declined, and a move cancels it', () => {
  const t = started()
  act(t, 'south', { t: 'offer-draw' }, 1, rng)
  expect(t.drawOffer).toBe('south')
  expect(act(t, 'south', { t: 'offer-draw' }, 1, rng).error).toBe('not_now')
  expect(act(t, 'north', { t: 'offer-draw' }, 1, rng).error).toBe('not_now')
  act(t, 'north', { t: 'answer-draw', accept: false }, 1, rng)
  expect(t.drawOffer).toBeNull()
  act(t, 'south', { t: 'offer-draw' }, 1, rng)
  act(t, 'south', first, 2, rng)
  expect(t.drawOffer).toBeNull()
  act(t, 'north', { t: 'offer-draw' }, 3, rng)
  act(t, 'south', { t: 'answer-draw', accept: true }, 3, rng)
  expect(t.result).toEqual({ winner: 'draw', reason: 'agreed', plies: 1 })
})

test("claim needs three idle minutes on the opponent's turn", () => {
  const t = started()
  act(t, 'south', first, 1000, rng)
  expect(act(t, 'south', { t: 'claim' }, 1000 + IDLE_CLAIM_MS - 1, rng).error).toBe('not_now')
  expect(act(t, 'north', { t: 'claim' }, 1000 + IDLE_CLAIM_MS, rng).error).toBe('not_now')
  act(t, 'south', { t: 'claim' }, 1000 + IDLE_CLAIM_MS, rng)
  expect(t.result).toEqual({ winner: 'south', reason: 'claim', plies: 1 })
})

test('rematch needs both players and starts a new game in the same room', () => {
  const t = started()
  act(t, 'north', { t: 'resign' }, 1, rng)
  act(t, 'south', { t: 'rematch' }, 2, rng)
  expect([t.phase, t.rematch]).toEqual(['over', ['south']])
  act(t, 'north', { t: 'rematch' }, 3, rng)
  expect([t.phase, t.game!.plies, t.result, t.id]).toEqual(['playing', 0, null, cfg.id])
})

test('lift is relayed only for the player own piece on their turn', () => {
  const t = started()
  expect(act(t, 'south', { t: 'lift', sq: sq(6, 1) }, 1, rng)).toEqual({ changed: false, relay: { t: 'lift', sq: sq(6, 1) } })
  expect(act(t, 'south', { t: 'lift', sq: sq(1, 0) }, 1, rng).relay).toBeUndefined()
  expect(act(t, 'north', { t: 'lift', sq: sq(1, 0) }, 1, rng).relay).toBeUndefined()
  expect(act(t, 'south', { t: 'lift', sq: null }, 1, rng).relay).toEqual({ t: 'lift', sq: null })
})

test('only the other side can answer a draw offer', () => {
  const t = started()
  act(t, 'south', { t: 'offer-draw' }, 1, rng)
  expect(act(t, 'south', { t: 'answer-draw', accept: true }, 2, rng)).toEqual({ changed: false, error: 'not_now' })
  expect([t.phase, t.drawOffer, t.result]).toEqual(['playing', 'south', null])
  act(t, 'north', { t: 'answer-draw', accept: false }, 3, rng)
  const before = structuredClone(t)
  act(t, 'north', { t: 'answer-draw', accept: true }, 4, rng)
  act(t, 'south', { t: 'answer-draw', accept: true }, 4, rng)
  expect(t).toEqual(before)
})

test('reconnect within 60 s continues the game', () => {
  const t = started()
  drop(t, 'north', 5000)
  expire(t, 5000 + AWAY_MS - 1)
  expect(t.phase).toBe('playing')
  expect(seat(t, B, 64_000, rng)).toBe('north')
  const n = t.seats.find(s => s.side === 'north')!
  expect([n.online, n.awaySince, wakeAt(t)]).toEqual([true, null, null])
  act(t, 'south', first, 65_000, rng)
  expect(act(t, 'north', { t: 'move', from: sq(1, 0), path: [sq(2, 1)] }, 66_000, rng).changed).toBe(true)
})

test('away for 60 s loses', () => {
  const t = started()
  drop(t, 'north', 5000)
  expect(wakeAt(t)).toBe(5000 + AWAY_MS)
  expire(t, 5000 + AWAY_MS)
  expect(t.result).toEqual({ winner: 'south', reason: 'left', plies: 0 })
  expect(t.seats).toHaveLength(1)
  expect(seat(t, B, 70_000, rng)).toBe('full')
})

test('waiting host away under 60 s keeps the room', () => {
  const t = newTable(cfg, 0)
  seat(t, A, 0, rng)
  drop(t, 'south', 0)
  expire(t, AWAY_MS - 1)
  expect(lobbyStatus(t)).toBe('waiting')
  expect(seat(t, A, AWAY_MS, rng)).toBe('south')
  drop(t, 'south', 100_000)
  expire(t, 100_000 + AWAY_MS)
  expect(lobbyStatus(t)).toBe('gone')
})

test('an away host gets a full 60 s once the game starts', () => {
  const t = newTable(cfg, 0)
  seat(t, A, 0, rng)
  drop(t, 'south', 0)
  seat(t, B, 50_000, rng)
  expect([t.phase, t.seats[0].online, t.seats[0].awaySince, t.seats[1].awaySince, wakeAt(t)]).toEqual(['playing', false, 50_000, null, 50_000 + AWAY_MS])
  expire(t, AWAY_MS + 1)
  expect([t.phase, t.seats.length]).toEqual(['playing', 2])
})

test('a repeated close keeps the first away time', () => {
  const t = started()
  drop(t, 'north', 5000)
  drop(t, 'north', 9000)
  expect(t.seats.find(s => s.side === 'north')!.awaySince).toBe(5000)
})

test('an empty new room expires', () => {
  expect(wakeAt(newTable(cfg, 0))).toBe(AWAY_MS)
})

test('both away: the first to leave loses', () => {
  const t = started()
  drop(t, 'south', 1000)
  drop(t, 'north', 2000)
  expire(t, 2000 + AWAY_MS)
  expect([t.result!.winner, t.result!.reason, lobbyStatus(t)]).toEqual(['north', 'left', 'gone'])
})

test('leaving mid-game resigns and frees the seat', () => {
  const t = started()
  act(t, 'north', { t: 'leave' }, 1, rng)
  expect(t.result).toMatchObject({ winner: 'south', reason: 'resign' })
  expect(t.seats).toHaveLength(1)
  expect(act(t, 'south', { t: 'rematch' }, 2, rng).error).toBe('not_now')
})

test('chat is trimmed, capped at 120 letters and one per second', () => {
  const t = started()
  expect(act(t, 'south', { t: 'chat', text: '  สวัสดี  ' }, 0, rng)).toEqual({ changed: true })
  expect(t.chat).toEqual([{ n: 1, side: 'south', text: 'สวัสดี' }])
  expect(act(t, 'south', { t: 'chat', text: 'a' }, 999, rng).error).toBe('too_fast')
  expect(act(t, 'south', { t: 'chat', text: 'a' }, 1000, rng).changed).toBe(true)
  expect(act(t, 'south', { t: 'chat', text: 'ก'.repeat(121) }, 5000, rng).error).toBe('too_long')
  expect(act(t, 'south', { t: 'chat', text: 'กี่'.repeat(120) }, 5000, rng).changed).toBe(true)
  expect(act(t, 'south', { t: 'chat', text: '   ' }, 9000, rng)).toEqual({ changed: false })
  for (let i = 0; i < 35; i++) act(t, 'north', { t: 'chat', text: `m${i}` }, 10_000 + i * 1000, rng)
  expect(t.chat).toHaveLength(CHAT_KEEP)
  expect(t.chat.at(-1)).toEqual({ n: t.chatSeq, side: 'north', text: 'm34' })
})

test('emotes are relayed at most every 500 ms', () => {
  const t = started()
  const e = { t: 'emote', e: 'laugh' } as const
  expect(act(t, 'south', e, 0, rng).relay).toEqual({ t: 'emote', side: 'south', e: 'laugh' })
  expect(act(t, 'south', e, 499, rng).relay).toBeUndefined()
  expect(act(t, 'south', e, 500, rng).relay).toEqual({ t: 'emote', side: 'south', e: 'laugh' })
})

test('views show each player their own side', () => {
  const t = started()
  const v = viewFor(t, 'north', 7)
  expect([v.you, v.players.south!.name, v.serverNow, v.pin]).toEqual(['north', 'มิว', 7, null])
  drop(t, 'south', 3)
  expect(viewFor(t, 'north', 7).players.south).toEqual({ name: 'มิว', avatar: '🧒', online: false, awaySince: 3, look })
})
