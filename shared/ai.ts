import { type Side, colOf, isDark, other, rowOf } from './board'
import { type GameState, type Move, DRAW_QUIET, applyMove, legalMoves, sameMove } from './rules'

export type Level = 'easy' | 'medium' | 'hard'

const WIN = 100000

export function evaluate(s: GameState, side: Side): number {
  let total = 0
  s.board.forEach((p, i) => {
    if (!p) return
    const r = rowOf(i)
    const c = colOf(i)
    let v = p.king ? 300 : 100
    if (!p.king) {
      v += 4 * (p.side === 'south' ? 7 - r : r)
      if (r === (p.side === 'south' ? 7 : 0)) v += 10
    }
    if (isDark(i) && r >= 3 && r <= 4 && c >= 2 && c <= 5) v += 3
    total += p.side === side ? v : -v
  })
  return total
}

class Timeout extends Error {}

const order = (moves: Move[], first?: Move): Move[] =>
  moves
    .map(m => ({ m, k: first && sameMove(m, first) ? 1000 : m.captured.length }))
    .sort((a, b) => b.k - a.k)
    .map(x => x.m)

export function rankMoves(
  s: GameState,
  depth: number,
  deadline?: number,
  now: () => number = () => performance.now(),
  firstGuess?: Move,
): { move: Move; score: number }[] {
  let nodes = 0
  const search = (st: GameState, d: number, alpha: number, beta: number, ply: number): number => {
    if (deadline !== undefined && (++nodes & 255) === 0 && now() > deadline) throw new Timeout()
    const moves = legalMoves(st)
    if (moves.length === 0) return -WIN + ply
    if (st.quiet >= DRAW_QUIET) return 0
    if (d === 0) return evaluate(st, st.turn)
    let best = -Infinity
    for (const m of order(moves)) {
      const v = -search(applyMove(st, m), d - 1, -beta, -alpha, ply + 1)
      if (v > best) best = v
      if (v > alpha) alpha = v
      if (alpha >= beta) break
    }
    return best
  }
  return order(legalMoves(s), firstGuess)
    .map(move => ({ move, score: -search(applyMove(s, move), depth - 1, -Infinity, Infinity, 1) }))
    .sort((a, b) => b.score - a.score)
}

export function chooseMove(
  s: GameState,
  level: Level,
  rng: () => number,
  limits: { depth?: number; maxMs?: number; now?: () => number } = {},
): Move {
  const moves = legalMoves(s)
  if (moves.length === 1) return moves[0]
  if (level === 'easy') return moves[Math.floor(rng() * moves.length)]
  if (level === 'medium') {
    const ranked = rankMoves(s, Math.min(3, limits.depth ?? 3))
    return rng() < 0.25 ? ranked[Math.floor(rng() * Math.min(3, ranked.length))].move : ranked[0].move
  }
  const now = limits.now ?? (() => performance.now())
  const deadline = now() + (limits.maxMs ?? 1200)
  let ranked = rankMoves(s, 1)
  for (let d = 2; d <= (limits.depth ?? 10); d++) {
    try {
      ranked = rankMoves(s, d, deadline, now, ranked[0].move)
    } catch (e) {
      if (e instanceof Timeout) break
      throw e
    }
  }
  const ties = ranked.filter(r => r.score === ranked[0].score)
  return ties[Math.floor(rng() * ties.length)].move
}
