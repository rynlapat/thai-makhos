import { describe, expect, it } from 'vitest'
import { type Level, chooseMove, evaluate } from './ai'
import type { Side } from './board'
import { type GameState, applyMove, legalMoves, newGame, result, sameMove } from './rules'
import { seeded } from './testing'

const randomMove = (s: GameState, rng: () => number) => {
  const ms = legalMoves(s)
  return ms[Math.floor(rng() * ms.length)]
}

function play(strong: Level, weak: Level, strongSide: Side, first: Side, seed: number, depth?: number): boolean {
  const rng = seeded(seed)
  let s = newGame(first)
  while (result(s) === null && s.plies < 200) {
    const level = s.turn === strongSide ? strong : weak
    s = applyMove(s, chooseMove(s, level, rng, level === 'easy' ? undefined : { depth }))
  }
  return result(s) === strongSide
}

function wins(strong: Level, depth?: number): number {
  let n = 0
  for (let i = 0; i < 10; i++) if (play(strong, 'easy', i % 2 === 0 ? 'south' : 'north', i % 4 < 2 ? 'south' : 'north', 100 + i, depth)) n++
  return n
}

describe('computer player', () => {
  it('every level returns a legal move', () => {
    const rng = seeded(1)
    let s = newGame('south')
    for (let i = 0; i < 40 && result(s) === null; i++) {
      for (const level of ['easy', 'medium', 'hard'] as Level[]) {
        const m = chooseMove(s, level, rng, { depth: 2 })
        expect(legalMoves(s).some(x => sameMove(x, m))).toBe(true)
      }
      s = applyMove(s, randomMove(s, rng))
    }
  })

  it('evaluate is symmetric', () => {
    const rng = seeded(2)
    let s = newGame('south')
    for (let i = 0; i < 20; i++) {
      for (let j = 0; j < 3 && result(s) === null; j++) s = applyMove(s, randomMove(s, rng))
      expect(evaluate(s, 'south')).toBe(-evaluate(s, 'north'))
    }
  })

  it('medium beats easy at least 7 of 10', () => {
    expect(wins('medium')).toBeGreaterThanOrEqual(7)
  })

  it('hard beats easy at least 9 of 10', () => {
    expect(wins('hard', 4)).toBeGreaterThanOrEqual(9)
  })
})
