import { expect, test } from 'vitest'
import type { Side } from '../../shared/board'
import type { EndReason, GameResult } from '../../shared/protocol'
import { DRAW_QUIET, type GameState, result } from '../../shared/rules'
import { stateFrom } from '../../shared/testing'
import { onlineReason, outcomeReason } from './outcome'

const empty = ['........', '........', '........', '........', '........', '........', '........', '........']
const blockedNorth = ['.n......', 's.s.....', '...s....', '........', '........', '........', '........', '........']
const blockedSouth = ['........', '........', '........', '........', '........', '..n.....', '.n......', 's.......']
const both = ['........', '........', '........', '....n...', '........', '....s...', '........', '........']

test('game still running has no reason', () => {
  expect(outcomeReason(stateFrom(both), false)).toBeNull()
})

test('resigning wins over the board', () => {
  expect(outcomeReason(stateFrom(both), true)).toBe('ยอมแพ้')
})

test('player loses with no pieces left', () => {
  expect(outcomeReason(stateFrom(empty.map((r, i) => (i === 0 ? '.n......' : r)), 'south'), false)).toBe('หมากหมดกระดาน')
})

test('player loses with pieces but no legal move', () => {
  expect(outcomeReason(stateFrom(blockedSouth, 'south'), false)).toBe('ไม่มีทางเดินแล้ว')
})

test('player wins by taking every computer piece', () => {
  expect(outcomeReason(stateFrom(empty.map((r, i) => (i === 7 ? 's.......' : r)), 'north'), false)).toBe('กินหมากคอมหมดกระดาน')
})

test('player wins when the computer cannot move', () => {
  expect(outcomeReason(stateFrom(blockedNorth, 'north'), false)).toBe('คอมไม่มีทางเดินแล้ว')
})

test('fifty quiet moves is a draw', () => {
  expect(outcomeReason(stateFrom(both, 'south', DRAW_QUIET), false)).toBe('เดินครบ 50 ตาโดยไม่มีการกินและไม่มีเบี้ยเดิน')
})

const ended = (winner: Side | 'draw', reason: EndReason): GameResult => ({ winner, reason, plies: 0 })
const byRules = (s: GameState): GameResult => ended(result(s)!, 'rules')

test('online reasons', () => {
  const s = stateFrom(both)
  expect(onlineReason(ended('north', 'resign'), 'south', s)).toBe('คุณยอมแพ้')
  expect(onlineReason(ended('north', 'resign'), 'north', s)).toBe('อีกฝ่ายยอมแพ้')
  expect(onlineReason(ended('south', 'left'), 'south', s)).toBe('อีกฝ่ายหลุดการเชื่อมต่อเกิน 60 วินาที')
  expect(onlineReason(ended('south', 'left'), 'north', s)).toBe('คุณหลุดการเชื่อมต่อเกิน 60 วินาที')
  expect(onlineReason(ended('north', 'claim'), 'north', s)).toBe('อีกฝ่ายไม่เดินเกิน 3 นาที')
  expect(onlineReason(ended('north', 'claim'), 'south', s)).toBe('คุณไม่เดินเกิน 3 นาที')
  expect(onlineReason(ended('draw', 'agreed'), 'south', s)).toBe('ตกลงเสมอกัน')
})

test('online rules reasons speak of the other player', () => {
  const southOnly = stateFrom(empty.map((r, i) => (i === 7 ? 's.......' : r)), 'north')
  const northOnly = stateFrom(empty.map((r, i) => (i === 0 ? '.n......' : r)), 'south')
  const southStuck = stateFrom(blockedSouth, 'south')
  const northStuck = stateFrom(blockedNorth, 'north')
  const quiet = stateFrom(both, 'south', DRAW_QUIET)
  expect(onlineReason(byRules(southOnly), 'south', southOnly)).toBe('กินหมากอีกฝ่ายหมดกระดาน')
  expect(onlineReason(byRules(northOnly), 'north', northOnly)).toBe('กินหมากอีกฝ่ายหมดกระดาน')
  expect(onlineReason(byRules(southStuck), 'north', southStuck)).toBe('อีกฝ่ายไม่มีทางเดินแล้ว')
  expect(onlineReason(byRules(northOnly), 'south', northOnly)).toBe('หมากหมดกระดาน')
  expect(onlineReason(byRules(northStuck), 'north', northStuck)).toBe('ไม่มีทางเดินแล้ว')
  expect(onlineReason(byRules(quiet), 'north', quiet)).toBe('เดินครบ 50 ตาโดยไม่มีการกินและไม่มีเบี้ยเดิน')
})
