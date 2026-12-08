import { other, type Side } from '../shared/board'
import type { Look } from '../shared/catalog'
import { type Award, AWAY_MS, CHAT_GAP_MS, CHAT_KEEP, CHAT_MAX, type ChatLine, type ClientMsg, type EndReason, type ErrorCode, type GameResult, EMOTE_GAP_MS, IDLE_CLAIM_MS, type Phase, type Profile, type RoomView, type ServerMsg, textLength } from '../shared/protocol'
import { applyMove, type GameState, legalMoves, type Move, newGame, result, sameMove } from '../shared/rules'

export interface RoomConfig { id: string; locked: boolean; pin: string | null; quick: boolean }
export interface Seat { id: number; name: string; avatar: string; side: Side; look: Look; online: boolean; awaySince: number | null; lastChat: number; lastEmote: number }
export interface Table extends RoomConfig {
  seats: Seat[]
  phase: Phase
  game: GameState | null
  lastMove: Move | null
  turnSince: number
  result: GameResult | null
  award: Partial<Record<Side, Award>> | null
  drawOffer: Side | null
  rematch: Side[]
  chat: ChatLine[]
  chatSeq: number
  createdAt: number
}
export interface Reply { changed: boolean; relay?: ServerMsg; error?: ErrorCode }

export const newTable = (cfg: RoomConfig, now: number): Table => ({
  ...cfg,
  seats: [],
  phase: 'waiting',
  game: null,
  lastMove: null,
  turnSince: now,
  result: null,
  award: null,
  drawOffer: null,
  rematch: [],
  chat: [],
  chatSeq: 0,
  createdAt: now,
})

function start(t: Table, now: number, rng: () => number): void {
  t.game = newGame(rng() < 0.5 ? 'south' : 'north')
  t.phase = 'playing'
  t.turnSince = now
  t.lastMove = null
  t.result = null
  t.award = null
  t.drawOffer = null
  t.rematch = []
  for (const s of t.seats) if (!s.online) s.awaySince = now
}

function finish(t: Table, winner: Side | 'draw', reason: EndReason): void {
  t.result = { winner, reason, plies: t.game!.plies }
  t.phase = 'over'
  t.drawOffer = null
  t.rematch = []
}

export function seat(t: Table, p: Profile, now: number, rng: () => number): Side | 'full' {
  const mine = t.seats.find(s => s.id === p.id)
  if (mine) {
    mine.online = true
    mine.awaySince = null
    return mine.side
  }
  if (t.phase !== 'waiting' || t.seats.length >= 2) return 'full'
  const side: Side = t.seats.length === 0 ? 'south' : 'north'
  t.seats.push({ id: p.id, name: p.name, avatar: p.avatar, side, look: p.look, online: true, awaySince: null, lastChat: Number.MIN_SAFE_INTEGER, lastEmote: Number.MIN_SAFE_INTEGER })
  if (t.seats.length === 2) start(t, now, rng)
  return side
}

export function lobbyStatus(t: Table): 'waiting' | 'full' | 'gone' {
  if (t.seats.length === 0) return 'gone'
  return t.phase === 'waiting' && t.seats.length === 1 ? 'waiting' : 'full'
}

const no = (error: ErrorCode): Reply => ({ changed: false, error })

export function act(t: Table, side: Side, msg: ClientMsg, now: number, rng: () => number): Reply {
  const playing = t.phase === 'playing'
  switch (msg.t) {
    case 'move': {
      if (!playing) return no('not_now')
      const g = t.game!
      if (g.turn !== side) return no('not_your_turn')
      const m = legalMoves(g).find(l => sameMove(l, { from: msg.from, path: msg.path, captured: [] }))
      if (!m) return no('illegal')
      t.game = applyMove(g, m)
      t.lastMove = m
      t.turnSince = now
      t.drawOffer = null
      const r = result(t.game)
      if (r !== null) finish(t, r, 'rules')
      return { changed: true }
    }
    case 'lift': {
      if (!playing || t.game!.turn !== side) return { changed: false }
      if (msg.sq !== null && t.game!.board[msg.sq]?.side !== side) return { changed: false }
      return { changed: false, relay: { t: 'lift', sq: msg.sq } }
    }
    case 'resign':
      if (!playing) return no('not_now')
      finish(t, other(side), 'resign')
      return { changed: true }
    case 'offer-draw':
      if (!playing || t.drawOffer !== null) return no('not_now')
      t.drawOffer = side
      return { changed: true }
    case 'answer-draw':
      if (!playing || t.drawOffer !== other(side)) return no('not_now')
      if (msg.accept) finish(t, 'draw', 'agreed')
      else t.drawOffer = null
      return { changed: true }
    case 'claim':
      if (!playing || t.game!.turn === side || now - t.turnSince < IDLE_CLAIM_MS) return no('not_now')
      finish(t, side, 'claim')
      return { changed: true }
    case 'rematch':
      if (t.phase !== 'over' || t.seats.length < 2) return no('not_now')
      if (!t.rematch.includes(side)) t.rematch.push(side)
      if (t.rematch.length === 2) start(t, now, rng)
      return { changed: true }
    case 'emote': {
      const me = t.seats.find(s => s.side === side)!
      if (now - me.lastEmote < EMOTE_GAP_MS) return { changed: false }
      me.lastEmote = now
      return { changed: false, relay: { t: 'emote', side, e: msg.e } }
    }
    case 'chat': {
      const text = msg.text.trim()
      if (text === '') return { changed: false }
      if (textLength(text) > CHAT_MAX) return no('too_long')
      const me = t.seats.find(s => s.side === side)!
      if (now - me.lastChat < CHAT_GAP_MS) return no('too_fast')
      t.chat = [...t.chat, { n: ++t.chatSeq, side, text }].slice(-CHAT_KEEP)
      me.lastChat = now
      return { changed: true }
    }
    case 'leave':
      if (playing) finish(t, other(side), 'resign')
      t.seats = t.seats.filter(s => s.side !== side)
      return { changed: true }
    default:
      return no('not_now')
  }
}

export function drop(t: Table, side: Side, now: number): void {
  const s = t.seats.find(x => x.side === side)
  if (!s?.online) return
  s.online = false
  s.awaySince = now
}

export function expire(t: Table, now: number): void {
  const gone = t.seats
    .filter(s => s.awaySince !== null && now - s.awaySince >= AWAY_MS)
    .sort((a, b) => a.awaySince! - b.awaySince!)
  for (const s of gone) {
    if (t.phase === 'playing') finish(t, other(s.side), 'left')
    t.seats = t.seats.filter(x => x !== s)
  }
}

export function wakeAt(t: Table): number | null {
  if (t.seats.length === 0) return t.createdAt + AWAY_MS
  const away = t.seats.flatMap(s => (s.awaySince === null ? [] : [s.awaySince]))
  return away.length ? Math.min(...away) + AWAY_MS : null
}

export function viewFor(t: Table, side: Side, now: number): RoomView {
  const players: RoomView['players'] = {}
  for (const s of t.seats) players[s.side] = { name: s.name, avatar: s.avatar, online: s.online, awaySince: s.awaySince, look: s.look }
  return {
    id: t.id, you: side, phase: t.phase, locked: t.locked, pin: t.pin, quick: t.quick, players,
    game: t.game, lastMove: t.lastMove, turnSince: t.turnSince, result: t.result, award: t.award?.[side] ?? null,
    drawOffer: t.drawOffer, rematch: t.rematch, chat: t.chat, serverNow: now,
  }
}
