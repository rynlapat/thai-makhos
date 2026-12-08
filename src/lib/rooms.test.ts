import { expect, test } from 'vitest'
import { CLOSE } from '../../shared/protocol'
import { afterClose, inviteLink, parseInvite, roomUrl } from './rooms'

test('invite links round trip', () => {
  expect(parseInvite(new URL(inviteLink('https://x', 'abcd2345', '0420')).hash)).toEqual({ id: 'abcd2345', pin: '0420' })
  expect(parseInvite(new URL(inviteLink('https://x', 'abcd2345', null)).hash)).toEqual({ id: 'abcd2345', pin: null })
  expect(parseInvite('#r=../../x')).toBeNull()
  expect(parseInvite('')).toBeNull()
  expect(parseInvite('#r=abcd234l')).toBeNull()
  expect(parseInvite('#r=abcd2345&p=12')).toEqual({ id: 'abcd2345', pin: null })
})

test('room socket url', () => {
  expect(roomUrl({ protocol: 'https:', host: 'x' }, 'abcd2345', 'tok', '0420')).toBe('wss://x/api/rooms/abcd2345/ws?token=tok&pin=0420')
  expect(roomUrl({ protocol: 'http:', host: 'x' }, 'abcd2345', 'tok', '0420')).toMatch(/^ws:/)
})

test('a closed room socket retries quick match once before the first view, else explains', () => {
  const fresh = { quick: true, retried: false, phase: null }
  expect(afterClose(CLOSE.full, fresh)).toEqual({ retry: true, message: null })
  expect(afterClose(CLOSE.notFound, fresh)).toEqual({ retry: true, message: null })
  expect(afterClose(CLOSE.full, { ...fresh, retried: true })).toEqual({ retry: false, message: 'ห้องนี้เต็มแล้ว' })
  expect(afterClose(CLOSE.notFound, { ...fresh, quick: false })).toEqual({ retry: false, message: 'ไม่พบห้องนี้ หรือห้องปิดไปแล้ว' })
  expect(afterClose(CLOSE.full, { ...fresh, phase: 'waiting' })).toEqual({ retry: false, message: 'ห้องนี้เต็มแล้ว' })
  const lost = { retry: false, message: 'หลุดการเชื่อมต่อนานเกิน 60 วินาที เกมนี้จบแล้ว' }
  expect(afterClose(CLOSE.full, { ...fresh, phase: 'playing' })).toEqual(lost)
  expect(afterClose(CLOSE.notFound, { quick: false, retried: false, phase: 'playing' })).toEqual(lost)
  expect(afterClose(CLOSE.wrongPin, { quick: false, retried: false, phase: null })).toEqual({ retry: false, message: 'รหัสห้องไม่ถูกต้อง' })
  expect(afterClose(CLOSE.left, { quick: false, retried: false, phase: 'over' })).toEqual({ retry: false, message: null })
})
