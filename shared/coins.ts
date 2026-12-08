import type { Side } from './board'
import type { Level } from './ai'
import type { GameResult } from './protocol'

export const ONLINE_COINS = { win: 30, draw: 15, loss: 10 }
export const CPU_COINS: Record<Level, number> = { easy: 5, medium: 15, hard: 40 }
export const DAILY_BONUS = 20
export const MIN_PLIES = 10

export type GrantKind = 'online' | 'cpu' | 'bonus'
export const DAILY_CAP: Record<GrantKind, number> = { online: 300, cpu: 100, bonus: 20 }

export function onlineAward(r: GameResult, side: Side): number {
  if (r.plies < MIN_PLIES) return 0
  if (r.winner === 'draw') return ONLINE_COINS.draw
  if (r.winner === side) return ONLINE_COINS.win
  return r.reason === 'rules' ? ONLINE_COINS.loss : 0
}

export function thaiDay(now: number): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}
