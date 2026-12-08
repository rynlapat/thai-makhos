import { expect, test } from 'vitest'
import { sq } from './board'
import { applyMove, legalMoves, newGame } from './rules'
import { boardRows, stateFrom } from './testing'

test('initial position', () => {
  expect(boardRows(newGame('south').board)).toEqual([
    '.n.n.n.n',
    'n.n.n.n.',
    '........',
    '........',
    '........',
    '........',
    '.s.s.s.s',
    's.s.s.s.',
  ])
  expect(newGame('north').turn).toBe('north')
})

test('man moves one square diagonally forward only', () => {
  const s = stateFrom(['........', '........', '........', '........', '...s....', '........', '........', 'n.......'])
  expect(legalMoves(s).map(m => m.path).sort()).toEqual([[sq(3, 2)], [sq(3, 4)]].sort())
})

test('man on the edge has one move', () => {
  const s = stateFrom(['........', '........', '........', 's.......', '........', '........', '........', 'n.......'])
  expect(legalMoves(s).map(m => m.path)).toEqual([[sq(2, 1)]])
})

test('north men move down the board', () => {
  const s = stateFrom(['.n......', '........', '........', '........', '........', '........', '........', 's.......'], 'north')
  expect(legalMoves(s).map(m => m.path).sort()).toEqual([[sq(1, 0)], [sq(1, 2)]].sort())
})

test('applying a simple move', () => {
  const s = newGame('south')
  const m = legalMoves(s).find(x => x.from === sq(6, 1) && x.path[0] === sq(5, 0))!
  const t = applyMove(s, m)
  expect(t.board[sq(6, 1)]).toBeNull()
  expect(t.board[sq(5, 0)]).toEqual({ side: 'south', king: false })
  expect(t.turn).toBe('north')
  expect(t.plies).toBe(1)
  expect(t.quiet).toBe(0)
  expect(s.board[sq(6, 1)]).not.toBeNull()
})
