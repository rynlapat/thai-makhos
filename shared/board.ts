export type Side = 'south' | 'north'
export interface Piece { side: Side; king: boolean }
export type Board = (Piece | null)[]

export const sq = (row: number, col: number): number => row * 8 + col
export const rowOf = (s: number): number => s >> 3
export const colOf = (s: number): number => s & 7
export const isDark = (s: number): boolean => (rowOf(s) + colOf(s)) % 2 === 1
export const other = (side: Side): Side => (side === 'south' ? 'north' : 'south')

export function initialBoard(): Board {
  const b: Board = Array(64).fill(null)
  for (let s = 0; s < 64; s++) {
    if (!isDark(s)) continue
    if (rowOf(s) <= 1) b[s] = { side: 'north', king: false }
    else if (rowOf(s) >= 6) b[s] = { side: 'south', king: false }
  }
  return b
}
