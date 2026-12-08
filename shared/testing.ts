import { type Board, type Piece, type Side, isDark } from './board'
import type { GameState } from './rules'

const CHARS: Record<string, Piece> = {
  s: { side: 'south', king: false },
  S: { side: 'south', king: true },
  n: { side: 'north', king: false },
  N: { side: 'north', king: true },
}

export function boardFrom(rows: string[]): Board {
  if (rows.length !== 8 || rows.some(row => row.length !== 8)) throw new Error('board must be 8 rows of 8 characters')
  const b: Board = Array(64).fill(null)
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === '.') return
      if (!(ch in CHARS)) throw new Error(`unknown character ${ch}`)
      if (!isDark(r * 8 + c)) throw new Error(`piece on light square ${r},${c}`)
      b[r * 8 + c] = { ...CHARS[ch] }
    }),
  )
  return b
}

export function boardRows(b: Board): string[] {
  const rows: string[] = []
  for (let r = 0; r < 8; r++) {
    let line = ''
    for (let c = 0; c < 8; c++) {
      const p = b[r * 8 + c]
      line += !p ? '.' : p.side === 'south' ? (p.king ? 'S' : 's') : p.king ? 'N' : 'n'
    }
    rows.push(line)
  }
  return rows
}

export const stateFrom = (rows: string[], turn: Side = 'south', quiet = 0): GameState => ({
  board: boardFrom(rows),
  turn,
  quiet,
  plies: 0,
})

export const seeded = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
