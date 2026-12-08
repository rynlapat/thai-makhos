import { expect, test } from 'vitest'
import { BOARDS, DEFAULT_EQUIPPED, EFFECTS, PIECES, boardItem, canEquip, effectItem, itemPrice, owns, pieceItem, shownColour } from './catalog'

test('catalogue meets the spec', () => {
  expect(BOARDS.length).toBeGreaterThanOrEqual(8)
  expect(PIECES.length).toBeGreaterThanOrEqual(8)
  expect(EFFECTS.length).toBeGreaterThanOrEqual(6)
  for (const list of [BOARDS, PIECES, EFFECTS]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
  const items = [
    ...BOARDS.map((b) => boardItem(b.id)),
    ...PIECES.flatMap((p) => p.colours.map((c) => pieceItem(p.id, c))),
    ...EFFECTS.map((e) => effectItem(e.id)),
  ]
  const free = items.filter((i) => itemPrice(i) === 0)
  expect(free.sort()).toEqual(['board:wood', 'piece:bottlecap:green', 'piece:bottlecap:red'])
  for (const i of items.filter((i) => !free.includes(i))) {
    expect(itemPrice(i)).toBeGreaterThanOrEqual(150)
    expect(itemPrice(i)).toBeLessThanOrEqual(1200)
  }
  for (const p of PIECES) expect(p.fallback[0]).not.toBe(p.fallback[1])
  expect(canEquip([], DEFAULT_EQUIPPED)).toBe(true)
})

test('itemPrice and owns', () => {
  expect(itemPrice('piece:cat:orange')).toBe(300)
  expect(itemPrice('piece:cat:green')).toBeNull()
  expect(itemPrice('board:nope')).toBeNull()
  expect(itemPrice('hat:x')).toBeNull()
  for (const junk of ['piece:cat:orange:junk', 'board:neon:x', 'effect:fire:x', 'piece:cat', 'board', ''])
    expect(itemPrice(junk)).toBeNull()
  expect(owns([], 'board:wood')).toBe(true)
  expect(owns([], 'board:neon')).toBe(false)
})

test('canEquip needs every part owned', () => {
  const e = { board: 'neon', piece: 'cat', colour: 'orange', effect: 'fire' } as const
  expect(canEquip([], e)).toBe(false)
  expect(canEquip(['piece:cat:orange', 'effect:fire'], e)).toBe(false)
  expect(canEquip(['board:neon', 'effect:fire'], e)).toBe(false)
  expect(canEquip(['board:neon', 'piece:cat:orange'], e)).toBe(false)
  expect(canEquip(['board:neon', 'piece:cat:orange'], { ...e, effect: null })).toBe(true)
  expect(canEquip(['board:neon', 'piece:cat:orange', 'effect:fire'], e)).toBe(true)
  expect(canEquip(['piece:cat:green'], { ...e, board: 'wood', colour: 'green' })).toBe(false)
})

test('clashing colours use the skin fallback', () => {
  const mine = { piece: 'bottlecap', colour: 'green', effect: null } as const
  expect(shownColour({ piece: 'bottlecap', colour: 'green', effect: null }, mine)).toBe('red')
  expect(shownColour({ piece: 'bottlecap', colour: 'red', effect: null }, mine)).toBe('red')
  expect(shownColour({ piece: 'cat', colour: 'white', effect: null }, { ...mine, colour: 'white' })).toBe('black')
  expect(shownColour({ piece: 'cat', colour: 'black', effect: null }, { ...mine, colour: 'white' })).toBe('black')
})
