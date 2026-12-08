import { type Board, type Piece, type Side, colOf, initialBoard, other, rowOf, sq } from './board'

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

interface Jump { over: number; land: number }

const farRow = (side: Side): number => (side === 'south' ? 0 : 7)

function manJumps(board: Board, from: number, piece: Piece): Jump[] {
  const jumps: Jump[] = []
  const dr = piece.side === 'south' ? -1 : 1
  for (const dc of [-1, 1]) {
    const r = rowOf(from) + dr
    const c = colOf(from) + dc
    const lr = r + dr
    const lc = c + dc
    if (lr < 0 || lr > 7 || lc < 0 || lc > 7) continue
    const target = board[sq(r, c)]
    if (target && target.side !== piece.side && board[sq(lr, lc)] === null) jumps.push({ over: sq(r, c), land: sq(lr, lc) })
  }
  return jumps
}

function captureMoves(s: GameState): Move[] {
  const out: Move[] = []
  s.board.forEach((piece, origin) => {
    if (!piece || piece.side !== s.turn || piece.king) return
    const board = s.board.slice()
    board[origin] = null
    const walk = (at: number, path: number[], captured: number[]): void => {
      const jumps = manJumps(board, at, piece)
      if (jumps.length === 0 || (path.length > 0 && rowOf(at) === farRow(piece.side))) {
        if (path.length > 0) out.push({ from: origin, path, captured })
        return
      }
      for (const { over, land } of jumps) {
        const taken = board[over]
        board[over] = null
        walk(land, [...path, land], [...captured, over])
        board[over] = taken
      }
    }
    walk(origin, [], [])
  })
  return out
}

export function legalMoves(s: GameState): Move[] {
  const captures = captureMoves(s)
  return captures.length > 0 ? captures : simpleMoves(s)
}

export function applyMove(s: GameState, m: Move): GameState {
  const board = s.board.slice()
  const piece = board[m.from]!
  board[m.from] = null
  for (const c of m.captured) board[c] = null
  const end = m.path[m.path.length - 1]
  board[end] = !piece.king && rowOf(end) === farRow(piece.side) ? { ...piece, king: true } : piece
  const reset = m.captured.length > 0 || !piece.king
  return { board, turn: other(s.turn), quiet: reset ? 0 : s.quiet + 1, plies: s.plies + 1 }
}

export const sameMove = (a: Move, b: Move): boolean =>
  a.from === b.from && a.path.length === b.path.length && a.path.every((x, i) => x === b.path[i])
