import { expect, test } from 'vitest'
import { inviteLink, parseInvite, roomUrl } from './rooms'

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
