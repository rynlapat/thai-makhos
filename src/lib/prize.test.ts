import { expect, test } from 'vitest'
import { cpuPrize, onlinePrize } from './prize'

test('online win pays its coins', () => {
  expect(onlinePrize({ coins: 30, why: 'ok' })).toBe('+30 เหรียญ')
})

test('online award cut by the cap says so', () => {
  expect(onlinePrize({ coins: 12, why: 'capped' })).toBe('+12 เหรียญ (ครบเพดานวันนี้แล้ว)')
})

test('online cap already full pays nothing', () => {
  expect(onlinePrize({ coins: 0, why: 'capped' })).toBe('วันนี้ได้เหรียญจากออนไลน์ครบ 300 แล้ว')
})

test('short online game pays nothing', () => {
  expect(onlinePrize({ coins: 0, why: 'short' })).toBe('เกมสั้นกว่า 10 ตา ไม่ได้เหรียญ')
})

test('no online award shows no line', () => {
  expect(onlinePrize({ coins: 0, why: 'none' })).toBeNull()
  expect(onlinePrize(null)).toBeNull()
})

test('cpu win while offline says so', () => {
  expect(cpuPrize(null, 'easy')).toBe('ออฟไลน์อยู่ เลยไม่ได้เหรียญ')
})

test('cpu win without a name asks for one', () => {
  expect(cpuPrize(null, 'easy', false)).toBe('ตั้งชื่อก่อนถึงจะได้เหรียญ')
})

test('cpu cap already full pays nothing', () => {
  expect(cpuPrize(0, 'hard')).toBe('วันนี้ได้เหรียญจากเล่นกับคอมครบ 100 แล้ว')
})

test('cpu award cut by the cap says so', () => {
  expect(cpuPrize(20, 'hard')).toBe('+20 เหรียญ (ครบเพดานวันนี้แล้ว)')
})

test('full cpu award pays its coins', () => {
  expect(cpuPrize(15, 'medium')).toBe('+15 เหรียญ')
})
