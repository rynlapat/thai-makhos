import { expect, test } from 'vitest'
import { DRAW_QUIET } from '../../shared/rules'
import { stateFrom } from '../../shared/testing'
import { outcomeReason } from './outcome'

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
