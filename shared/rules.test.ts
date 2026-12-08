import { expect, test } from 'vitest'
import { sq } from './board'
import { applyMove, legalMoves, newGame } from './rules'
import { boardFrom, boardRows, stateFrom } from './testing'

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

test('man captures forward and capture is compulsory', () => {
  const s = stateFrom(['........', '........', '........', '....n...', '...s....', '........', '........', '........'])
  expect(legalMoves(s)).toEqual([{ from: sq(4, 3), path: [sq(2, 5)], captured: [sq(3, 4)] }])
})

test('man cannot capture backward', () => {
  const s = stateFrom(['........', '........', '........', '........', '...s....', '....n...', '........', '........'])
  expect(legalMoves(s).every(m => m.captured.length === 0)).toBe(true)
})

test('multi capture must continue to the end', () => {
  const s = stateFrom(['........', '........', '........', '....n...', '........', '..n.....', '.s......', '........'])
  expect(legalMoves(s)).toEqual([{ from: sq(6, 1), path: [sq(4, 3), sq(2, 5)], captured: [sq(5, 2), sq(3, 4)] }])
})

test('any capture route may be chosen', () => {
  const s = stateFrom(['........', '........', '........', '........', '........', '..n.n...', '...s....', '........'])
  expect(legalMoves(s).map(m => m.path).sort()).toEqual([[sq(4, 1)], [sq(4, 5)]].sort())
})

test('promotion mid-capture ends the turn', () => {
  const s = stateFrom(['........', '..n.n...', '.s......', '........', '........', '........', '........', '......n.'])
  const moves = legalMoves(s)
  expect(moves).toEqual([{ from: sq(2, 1), path: [sq(0, 3)], captured: [sq(1, 2)] }])
  const t = applyMove(s, moves[0])
  expect(t.board[sq(0, 3)]).toEqual({ side: 'south', king: true })
  expect(t.board[sq(1, 4)]).toEqual({ side: 'north', king: false })
  expect(t.turn).toBe('north')
})

test('north man promotes on row 7', () => {
  const s = stateFrom(['........', '........', '........', '........', '........', '........', '.n......', '......s.'], 'north')
  const t = applyMove(s, legalMoves(s).find(m => m.path[0] === sq(7, 0))!)
  expect(t.board[sq(7, 0)]).toEqual({ side: 'north', king: true })
})

test('boardFrom rejects bad input', () => {
  expect(() => boardFrom(['x.......', ...Array(7).fill('........')])).toThrow()
  expect(() => boardFrom(Array(7).fill('........'))).toThrow()
  expect(() => boardFrom(['.......', ...Array(7).fill('........')])).toThrow()
})
