import { expect, test } from 'vitest'
import { isPin, isRoomId, parseClient, textLength } from './protocol'

test('parseClient accepts each message', () => {
  expect(parseClient('{"t":"move","from":41,"path":[32]}')).toEqual({ t: 'move', from: 41, path: [32] })
  expect(parseClient('{"t":"lift","sq":null}')).toEqual({ t: 'lift', sq: null })
  expect(parseClient('{"t":"emote","e":"wai"}')).toEqual({ t: 'emote', e: 'wai' })
  expect(parseClient('{"t":"chat","text":"ตาดี!"}')).toEqual({ t: 'chat', text: 'ตาดี!' })
  expect(parseClient('{"t":"answer-draw","accept":false}')).toEqual({ t: 'answer-draw', accept: false })
  for (const t of ['resign', 'offer-draw', 'claim', 'rematch', 'leave']) expect(parseClient(JSON.stringify({ t }))).toEqual({ t })
})

test('parseClient rejects junk', () => {
  const junk = ['', 'nope', '[]', 'null', '{"t":"fly"}', '{"t":"move","from":64,"path":[1]}', '{"t":"move","from":1,"path":[]}',
    '{"t":"move","from":1,"path":[1.5]}', '{"t":"move","from":1,"path":[1,2,3,4,5,6,7,8,9]}', '{"t":"emote","e":"dance"}',
    '{"t":"chat","text":5}', '{"t":"lift","sq":-1}', '{"t":"answer-draw","accept":"yes"}', JSON.stringify({ t: 'chat', text: 'x'.repeat(481) }),
    'x'.repeat(5000)]
  for (const raw of junk) expect(parseClient(raw)).toBeNull()
})

test('parseClient drops unknown fields', () => {
  expect(parseClient('{"t":"resign","side":"north"}')).toEqual({ t: 'resign' })
})

test('textLength counts Thai letters with marks once', () => {
  expect(textLength('กี่')).toBe(1)
  expect(textLength('ตาดี!')).toBe(4)
  expect(textLength('👍🏽')).toBe(1)
})

test('room ids and pins', () => {
  expect(isRoomId('abcd2345')).toBe(true)
  expect(isRoomId('abcd234')).toBe(false)
  expect(isRoomId('abcd234l')).toBe(false)
  expect(isPin('0420')).toBe(true)
  expect(isPin('42')).toBe(false)
})
