import { expect, test } from 'vitest'
import { sq } from '../../shared/board'
import { legalMoves, newGame } from '../../shared/rules'
import { stateFrom } from '../../shared/testing'
import { answerEmote, autoEmotes } from './reactions'

test('double capture makes mover laugh and victim shocked', () => {
  const s = stateFrom(['........', '........', '........', '....n...', '........', '..n.....', '.s......', '........'])
  expect(autoEmotes(s, legalMoves(s)[0])).toEqual({ south: 'laugh', north: 'shock' })
})

test('promotion gives thumbs', () => {
  const s = stateFrom(['........', '........', '........', '........', '........', '........', '.n......', '......s.'], 'north')
  expect(autoEmotes(s, legalMoves(s).find(m => m.path[0] === sq(7, 0))!)).toEqual({ north: 'thumbs' })
})

test('quiet move gives nothing', () => {
  const s = newGame('south')
  expect(autoEmotes(s, legalMoves(s)[0])).toEqual({})
})

test('answerEmote replies or stays quiet', () => {
  expect(answerEmote('thumbs', () => 0)).toBe('wai')
  expect(answerEmote('thumbs', () => 0.9)).toBeNull()
})
