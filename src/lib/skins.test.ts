import { expect, test } from 'vitest'
import { CPU_LOOK, DEFAULT_EQUIPPED, type Look } from '../../shared/catalog'
import { stateFrom } from '../../shared/testing'
import { boardVars, looksFor, moverEffect } from './skins'

const look = (piece: string, colour: Look['colour'], effect: string | null = null): Look => ({ piece, colour, effect })

test('clashing colours use the skin\'s fallback', () => {
  expect(looksFor('south', DEFAULT_EQUIPPED, DEFAULT_EQUIPPED).north.colour).toBe('red')
  expect(looksFor('south', look('bottlecap', 'red'), CPU_LOOK).north.colour).toBe('green')
  expect(looksFor('north', look('cat', 'black'), look('cat', 'black')).south.colour).toBe('white')
  expect(looksFor('south', look('lacquer', 'white'), look('lacquer', 'white')).north.colour).toBe('black')
  expect(looksFor('south', look('flower', 'pink'), look('frog', 'green')).north).toEqual(look('frog', 'green'))
})

test('my own look is never changed', () => {
  const mine = look('bottlecap', 'red', 'fire')
  expect(looksFor('south', mine, CPU_LOOK).south).toBe(mine)
  expect(looksFor('north', mine, mine).north).toBe(mine)
})

test('board vars fall back to wood', () => {
  expect(boardVars('nope')).toBe(boardVars('wood'))
  expect(boardVars('wood')).toContain('--board-light: #f0d3a3')
  expect(boardVars('neon')).toContain('--frame:')
  expect(boardVars('neon')).not.toBe(boardVars('wood'))
})

test('mover effect follows the owner of the moved piece', () => {
  const looks = { south: look('bottlecap', 'green'), north: look('bottlecap', 'red', 'petals') }
  const northMoved = stateFrom(['........', '........', '........', '....n...', '........', '........', '........', '........'], 'south')
  expect(moverEffect(northMoved, { from: 19, path: [28], captured: [] }, looks)).toBe('🌸')
  const southMoved = stateFrom(['........', '........', '........', '....s...', '........', '........', '........', '........'], 'north')
  expect(moverEffect(southMoved, { from: 37, path: [28], captured: [] }, looks)).toBeNull()
  expect(moverEffect(northMoved, null, looks)).toBeNull()
})
