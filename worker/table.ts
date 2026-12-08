import { other, type Side } from '../shared/board'
import { type ChatLine, type ClientMsg, type EndReason, type ErrorCode, type GameResult, IDLE_CLAIM_MS, type Phase, type Profile, type ServerMsg } from '../shared/protocol'
import { applyMove, type GameState, legalMoves, type Move, newGame, result, sameMove } from '../shared/rules'

export interface RoomConfig { id: string; locked: boolean; pin: string | null; quick: boolean }
export interface Seat { id: number; name: string; avatar: string; side: Side; online: boolean; awaySince: number | null; lastChat: number; lastEmote: number }
export interface Table extends RoomConfig {
  seats: Seat[]
  phase: Phase
  game: GameState | null
  lastMove: Move | null
  turnSince: number
  result: GameResult | null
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
  t.drawOffer = null
  t.rematch = []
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
  t.seats.push({ id: p.id, name: p.name, avatar: p.avatar, side, online: true, awaySince: null, lastChat: 0, lastEmote: 0 })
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
    default:
      return no('not_now')
  }
}
