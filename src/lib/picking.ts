import type { Side } from '../../shared/board'
import type { GameState, Move } from '../../shared/rules'

export interface BoardGame {
  readonly state: GameState
  readonly me: Side
  readonly selected: number | null
  readonly partial: number[]
  readonly lifted: number | null
  readonly lastMove: Move | null
  movable(): number[]
  targets(): number[]
  click(sq: number): void
}

const startsWith = (path: number[], prefix: number[]): boolean => prefix.every((x, i) => path[i] === x)
const ascending = (xs: number[]): number[] => [...new Set(xs)].sort((a, b) => a - b)

const candidates = (moves: Move[], selected: number | null, partial: number[]): Move[] =>
  moves.filter(m => m.from === selected && startsWith(m.path, partial))

export const movableFrom = (moves: Move[]): number[] => ascending(moves.map(m => m.from))

export function targetsFrom(moves: Move[], selected: number | null, partial: number[]): number[] {
  if (selected === null) return movableFrom(moves)
  return ascending(candidates(moves, selected, partial).filter(m => m.path.length > partial.length).map(m => m.path[partial.length]))
}

export function pick(
  moves: Move[],
  selected: number | null,
  partial: number[],
  sq: number,
): { selected: number | null; partial: number[]; commit: Move | null } {
  if (selected !== null && targetsFrom(moves, selected, partial).includes(sq)) {
    const next = [...partial, sq]
    const matching = candidates(moves, selected, next)
    return { selected, partial: next, commit: matching.length === 1 ? matching[0] : null }
  }
  return { selected: sq !== selected && movableFrom(moves).includes(sq) ? sq : null, partial: [], commit: null }
}
