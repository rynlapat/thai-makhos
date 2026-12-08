import { type Board, type Side, colOf, initialBoard, other, rowOf, sq } from './board'

export interface Move { from: number; path: number[]; captured: number[] }
export interface GameState { board: Board; turn: Side; quiet: number; plies: number }

export const DRAW_QUIET = 50

export const newGame = (first: Side): GameState => ({ board: initialBoard(), turn: first, quiet: 0, plies: 0 })

function simpleMoves(s: GameState): Move[] {
  const moves: Move[] = []
  const dr = s.turn === 'south' ? -1 : 1
  s.board.forEach((p, from) => {
    if (!p || p.side !== s.turn || p.king) return
    for (const dc of [-1, 1]) {
      const r = rowOf(from) + dr
      const c = colOf(from) + dc
      if (r < 0 || r > 7 || c < 0 || c > 7) continue
      if (s.board[sq(r, c)] === null) moves.push({ from, path: [sq(r, c)], captured: [] })
    }
  })
  return moves
}

export function legalMoves(s: GameState): Move[] {
  return simpleMoves(s)
}

export function applyMove(s: GameState, m: Move): GameState {
  const board = s.board.slice()
  const piece = board[m.from]!
  board[m.from] = null
  for (const c of m.captured) board[c] = null
  board[m.path[m.path.length - 1]] = piece
  const reset = m.captured.length > 0 || !piece.king
  return { board, turn: other(s.turn), quiet: reset ? 0 : s.quiet + 1, plies: s.plies + 1 }
}

export const sameMove = (a: Move, b: Move): boolean =>
  a.from === b.from && a.path.length === b.path.length && a.path.every((x, i) => x === b.path[i])
