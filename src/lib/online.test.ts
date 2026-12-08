import { expect, test } from 'vitest'
import { sq } from '../../shared/board'
import { type ClientMsg, IDLE_CLAIM_MS, type RoomView, type ServerMsg } from '../../shared/protocol'
import { applyMove, legalMoves, newGame } from '../../shared/rules'
import { stateFrom } from '../../shared/testing'
import { OnlineGame } from './online.svelte'
import type { LinkStatus } from './socket'

const player = (over = {}) => ({ name: 'x', avatar: '🙂', online: true, awaySince: null, look: { piece: 'bottlecap', colour: 'green' as const, effect: null }, ...over })

function view(over: Partial<RoomView> = {}): RoomView {
  return {
    id: 'abcdefgh',
    you: 'south',
    phase: 'playing',
    locked: false,
    pin: null,
    quick: false,
    players: { south: player(), north: player() },
    game: newGame('south'),
    lastMove: null,
    turnSince: 0,
    result: null,
    award: null,
    drawOffer: null,
    rematch: [],
    chat: [],
    serverNow: 0,
    ...over,
  }
}

function setup(first: RoomView = view(), now = () => 0) {
  const sent: ClientMsg[] = []
  let deliver: (m: ServerMsg) => void = () => {}
  let status: (s: LinkStatus, code: number | null) => void = () => {}
  const game = new OnlineGame({
    connect: (m, s) => {
      deliver = m
      status = s
      return { send: x => sent.push(x), close: () => {} }
    },
    wait: () => new Promise(() => {}),
    now,
  })
  status('open', null)
  deliver({ t: 'view', view: first })
  return { game, sent, deliver: (m: ServerMsg) => deliver(m), status: (s: LinkStatus, c: number | null = null) => status(s, c) }
}

test('north player sees their own pieces as movable', () => {
  const { game } = setup(view({ you: 'north', game: newGame('north') }))
  expect(game.movable()).toEqual([sq(1, 0), sq(1, 2), sq(1, 4), sq(1, 6)])
})

test('committing a move sends it once and waits for the server', () => {
  const { game, sent, deliver } = setup()
  game.click(sq(6, 1))
  game.click(sq(5, 0))
  expect(sent).toEqual([{ t: 'lift', sq: sq(6, 1) }, { t: 'move', from: sq(6, 1), path: [sq(5, 0)] }])
  game.click(sq(6, 1))
  expect(sent).toHaveLength(2)
  deliver({ t: 'error', code: 'illegal' })
  expect(game.sending).toBe(false)
  expect(game.error).toBe('เดินแบบนี้ไม่ได้')
})

test('selection is shown to the opponent', () => {
  const { game, sent } = setup()
  game.click(sq(6, 1))
  game.click(sq(6, 1))
  expect(sent).toEqual([{ t: 'lift', sq: sq(6, 1) }, { t: 'lift', sq: null }])
})

test('opponent lift raises their piece and clears when the turn passes', () => {
  const g = newGame('south')
  const { game, deliver } = setup(view({ you: 'north', game: g }))
  deliver({ t: 'lift', sq: sq(6, 1) })
  expect(game.lifted).toBe(sq(6, 1))
  const move = legalMoves(g)[0]
  deliver({ t: 'view', view: view({ you: 'north', game: applyMove(g, move), lastMove: move }) })
  expect(game.lifted).toBeNull()
})

test('a received double capture plays the gestures', () => {
  const before = stateFrom(['........', '........', '........', '....n...', '........', '..n.....', '.s......', '........'])
  const move = legalMoves(before)[0]
  const { game, deliver } = setup(view({ game: before }))
  deliver({ t: 'view', view: view({ game: applyMove(before, move), lastMove: move }) })
  expect(game.bubbles).toEqual({ south: 'laugh', north: 'shock' })
})

test('emotes show locally and are sent; received emotes show for that side', () => {
  const { game, sent, deliver } = setup()
  game.emote('wai')
  expect(game.bubbles.south).toBe('wai')
  expect(sent).toEqual([{ t: 'emote', e: 'wai' }])
  deliver({ t: 'emote', side: 'north', e: 'think' })
  expect(game.bubbles.north).toBe('think')
})

test('outcome follows the server result', () => {
  const over = (winner: 'north' | 'draw') => view({ you: 'north', phase: 'over', result: { winner, reason: 'rules', plies: 3 } })
  const { game, deliver } = setup(over('north'))
  expect(game.outcome).toBe('win')
  deliver({ t: 'view', view: over('draw') })
  expect(game.outcome).toBe('draw')
})

test('claimable after three idle minutes on the opponent turn', () => {
  let t = 5_000
  const base = { serverNow: 10_000, turnSince: 10_000, you: 'north' as const }
  const { game, deliver } = setup(view(base), () => t)
  t = 5_000 + IDLE_CLAIM_MS - 1
  expect(game.claimable()).toBe(false)
  t = 5_000 + IDLE_CLAIM_MS
  expect(game.claimable()).toBe(true)
  deliver({ t: 'view', view: view({ ...base, serverNow: 10_000 + IDLE_CLAIM_MS, players: { south: player({ online: false }), north: player() } }) })
  expect(game.claimable()).toBe(false)
})

test('opponent away countdown', () => {
  const { game } = setup(view({ serverNow: 100_000, players: { south: player(), north: player({ online: false, awaySince: 85_000 }) } }))
  expect(game.awaySeconds()).toBe(45)
})

test('mute hides opponent chat until the next game', () => {
  const chat = [{ n: 1, side: 'south' as const, text: 'a' }, { n: 2, side: 'north' as const, text: 'b' }]
  const over = view({ phase: 'over', chat, result: { winner: 'draw', reason: 'agreed', plies: 0 } })
  const { game, deliver } = setup(over)
  game.muted = true
  expect(game.chat.map(l => l.n)).toEqual([1])
  deliver({ t: 'view', view: view({ chat }) })
  expect(game.muted).toBe(false)
  expect(game.chat).toHaveLength(2)
})

test('clicks are ignored while the link is retrying', () => {
  const { game, sent, status } = setup()
  status('retrying', 1006)
  game.click(sq(6, 1))
  expect(sent).toEqual([])
})

test('a chat error keeps the selection', () => {
  const { game, sent, deliver } = setup()
  game.click(sq(6, 1))
  deliver({ t: 'error', code: 'too_fast' })
  expect(game.selected).toBe(sq(6, 1))
  expect(game.partial).toEqual([])
  expect(sent).toEqual([{ t: 'lift', sq: sq(6, 1) }])
})

test('an illegal reply to a sent move clears the selection and the lift', () => {
  const { game, sent, deliver } = setup()
  game.click(sq(6, 1))
  game.click(sq(5, 0))
  deliver({ t: 'error', code: 'illegal' })
  expect(game.selected).toBeNull()
  expect(game.partial).toEqual([])
  expect(sent.at(-1)).toEqual({ t: 'lift', sq: null })
})

test('a chat-only view keeps sending locked', () => {
  const { game, sent, deliver } = setup()
  game.click(sq(6, 1))
  game.click(sq(5, 0))
  deliver({ t: 'view', view: view({ chat: [{ n: 1, side: 'north', text: 'hi' }] }) })
  expect(game.sending).toBe(true)
  game.click(sq(6, 1))
  expect(sent).toHaveLength(2)
})

test('a move lost to a dead socket unlocks after reconnect', () => {
  const { game, status, deliver } = setup()
  game.click(sq(6, 1))
  game.click(sq(5, 0))
  status('retrying')
  status('open')
  deliver({ t: 'view', view: view() })
  expect(game.movable()).not.toEqual([])
})
