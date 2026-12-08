import { expect, test } from 'vitest'
import { sq } from '../shared/board'
import { type ClientMsg, IDLE_CLAIM_MS } from '../shared/protocol'
import { stateFrom } from '../shared/testing'
import { act, lobbyStatus, newTable, seat } from './table'

const A = { id: 1, name: 'มิว', avatar: '🧒' }
const B = { id: 2, name: 'ต้น', avatar: '🧔' }
const C = { id: 3, name: 'ฟ้า', avatar: '👧' }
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
