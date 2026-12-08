import { expect, test } from 'vitest'
import type { Side } from './board'
import { CPU_COINS, onlineAward, thaiDay } from './coins'
import type { EndReason, GameResult } from './protocol'

test('online awards follow the table', () => {
  const r = (winner: Side | 'draw', reason: EndReason, plies = 10): GameResult => ({ winner, reason, plies })
  expect(onlineAward(r('south', 'rules'), 'south')).toBe(30)
  expect(onlineAward(r('south', 'rules'), 'north')).toBe(10)
  expect(onlineAward(r('draw', 'rules'), 'north')).toBe(15)
  expect(onlineAward(r('draw', 'agreed'), 'south')).toBe(15)
  for (const reason of ['resign', 'left', 'claim'] as const) {
    expect(onlineAward(r('south', reason), 'south')).toBe(30)
    expect(onlineAward(r('south', reason), 'north')).toBe(0)
  }
})

test('games under 10 plies pay nobody', () => {
  for (const reason of ['rules', 'resign', 'left', 'claim', 'agreed'] as const)
    for (const side of ['south', 'north'] as const)
      expect(onlineAward({ winner: reason === 'agreed' ? 'draw' : 'south', reason, plies: 9 }, side)).toBe(0)
})

test('computer wins pay 5, 15, 40', () => {
  expect([CPU_COINS.easy, CPU_COINS.medium, CPU_COINS.hard]).toEqual([5, 15, 40])
})

test('thaiDay switches at 17:00 UTC', () => {
  expect(thaiDay(Date.UTC(2026, 11, 9, 16, 59, 59))).toBe('2026-12-09')
  expect(thaiDay(Date.UTC(2026, 11, 9, 17, 0, 0))).toBe('2026-12-10')
})
