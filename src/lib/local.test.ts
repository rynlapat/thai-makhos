import { expect, test } from 'vitest'
import { sq } from '../../shared/board'
import { type GameState, type Move, legalMoves } from '../../shared/rules'
import { stateFrom } from '../../shared/testing'
import type { Mover } from './ai-client'
import { LocalGame } from './local.svelte'

const first: Mover = async s => legalMoves(s)[0]
const flush = () => new Promise(r => setTimeout(r, 0))
const game = (opts: { rng?: () => number; state?: GameState; mover?: Mover } = {}) => {
  const g = new LocalGame({ level: 'easy', mover: opts.mover ?? first, rng: opts.rng ?? (() => 0.1), wait: () => Promise.resolve(), state: opts.state })
  g.start()
  return g
}
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b)

test('player first: front pieces are movable', () => {
  expect(game().movable()).toEqual(sorted([sq(6, 1), sq(6, 3), sq(6, 5), sq(6, 7)]))
})

test('a move commits and the computer replies', async () => {
  const g = game()
  g.click(sq(6, 1))
  g.click(sq(5, 0))
  await flush()
  expect(g.state.plies).toBe(2)
  expect(g.state.turn).toBe('south')
  expect(g.lastMove!.from).toBeLessThan(sq(3, 0))
})

test('forced capture: only capturing pieces are movable', () => {
  const g = game({ state: stateFrom(['........', '........', '........', '....n...', '...s....', '........', '........', '........']) })
  expect(g.movable()).toEqual([sq(4, 3)])
})

test('shared capture prefix waits for the next square', () => {
  const g = game({ state: stateFrom(['........', '........', '.S......', '..n.n...', '........', '..n.....', '........', '........']) })
  g.click(sq(2, 1))
  g.click(sq(4, 3))
  expect(g.state.plies).toBe(0)
  expect(g.targets()).toEqual(sorted([sq(2, 5), sq(6, 1)]))
  g.click(sq(2, 5))
  expect(g.lastMove!.path).toEqual([sq(4, 3), sq(2, 5), sq(6, 1)])
})

test('clicking the selected piece deselects it', () => {
  const g = game()
  g.click(sq(6, 1))
  expect(g.selected).toBe(sq(6, 1))
  expect(g.targets()).toEqual(sorted([sq(5, 0), sq(5, 2)]))
  g.click(sq(6, 1))
  expect(g.selected).toBeNull()
  expect(g.targets()).toEqual(g.movable())
})

test('clicks during the computer turn are ignored', async () => {
  let resolve!: (m: Move) => void
  let asked!: GameState
  const g = game({ rng: () => 0.9, mover: s => { asked = s; return new Promise(r => { resolve = r }) } })
  expect(g.thinking).toBe(true)
  g.click(sq(6, 1))
  expect(g.selected).toBeNull()
  expect(g.movable()).toEqual([])
  resolve(legalMoves(asked)[0])
  await flush()
  expect(g.state.plies).toBe(1)
  expect(g.thinking).toBe(false)
  g.click(sq(6, 1))
  expect(g.selected).toBe(sq(6, 1))
})

test('clicks after the game ends are ignored', () => {
  const g = game({ state: stateFrom(['.n.n....', '..s.....', '........', '........', '........', '........', '........', '........']) })
  expect(g.outcome).toBe('lose')
  g.click(sq(1, 2))
  expect(g.selected).toBeNull()
  expect(g.state.plies).toBe(0)
})

test('resign loses and rematch restarts', async () => {
  const g = game()
  g.click(sq(6, 1))
  g.click(sq(5, 0))
  g.resign()
  expect(g.outcome).toBe('lose')
  await flush()
  expect(g.state.plies).toBe(1)
  g.rematch()
  expect(g.state.plies).toBe(0)
  expect(g.outcome).toBeNull()
  expect(g.resigned).toBe(false)
})

test('player emote shows a bubble', () => {
  const g = game()
  g.emote('laugh')
  expect(g.bubbles.south).toBe('laugh')
})

test('repeating an emote gives the bubble a new id', () => {
  const g = game()
  g.emote('laugh')
  const id = g.bubbleIds.south
  g.emote('laugh')
  expect(g.bubbles.south).toBe('laugh')
  expect(g.bubbleIds.south).toBeGreaterThan(id)
})

test('an older bubble timer does not clear a newer emote', async () => {
  const timers: (() => void)[] = []
  const g = new LocalGame({ level: 'easy', mover: first, rng: () => 0.9, wait: () => new Promise(r => { timers.push(r) }), state: stateFrom(['........', '........', '........', '....n...', '...s....', '........', '........', '........']) })
  g.start()
  g.emote('laugh')
  g.emote('wai')
  timers[0]()
  await flush()
  expect(g.bubbles.south).toBe('wai')
})

test('a failing mover still plays a random legal move', async () => {
  const g = game({ rng: () => 0.9, mover: () => Promise.reject(new Error('worker died')) })
  await flush()
  expect(g.state.plies).toBe(1)
  expect(g.state.turn).toBe('south')
  expect(g.lastMove!.from).toBeLessThan(sq(3, 0))
  expect(g.thinking).toBe(false)
})
