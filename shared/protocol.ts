import type { Side } from './board'
import type { Equipped, Look } from './catalog'
import { type Emote, EMOTES } from './emotes'
import type { GameState, Move } from './rules'

export const NAME_MAX = 16
export const CHAT_MAX = 120
export const CHAT_GAP_MS = 1000
export const CHAT_KEEP = 30
export const EMOTE_GAP_MS = 500
export const AWAY_MS = 60_000
export const IDLE_CLAIM_MS = 180_000
export const MATCH_HINT_MS = 30_000
export const MESSAGE_MAX = 2048
const CHAT_UNITS_MAX = 480

export const CLOSE = { replaced: 4000, unauthorized: 4001, wrongPin: 4003, notFound: 4004, full: 4009, left: 4010 } as const

export const AVATARS = ['🙂', '🧒', '👧', '🧑', '👩', '🧔', '👵', '👴', '🐱', '🐶', '🐼', '🐸'] as const

export const QUICK_LINES = ['สวัสดี', 'ตาดี!', 'รอแป๊บนะ', 'เก่งจัง', 'พลาดซะแล้ว', 'อีกตาไหม', 'ขอบคุณที่เล่นด้วย'] as const

const segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' })

export const textLength = (s: string): number => [...segmenter.segment(s)].length

export const isRoomId = (x: unknown): x is string => typeof x === 'string' && /^[abcdefghjkmnpqrstuvwxyz23456789]{8}$/.test(x)

const ID_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'

export const newRoomId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => ID_CHARS[b % ID_CHARS.length]).join('')

export const isPin = (x: unknown): x is string => typeof x === 'string' && /^\d{4}$/.test(x)

export interface Profile { id: number; name: string; avatar: string; look: Look }
export interface Wallet { coins: number; owned: string[]; equipped: Equipped }
export interface GrantResponse { granted: number; coins: number }
export interface RegisterRequest { name: string; avatar: string }
export interface RegisterResponse { token: string; profile: Profile }
export interface MeResponse { profile: Profile }
export interface RoomSummary { id: string; host: string; avatar: string; locked: boolean }
export interface RoomsResponse { rooms: RoomSummary[] }
export interface CreateRoomRequest { locked: boolean }
export interface CreateRoomResponse { id: string; pin: string | null }
export interface RoomIdResponse { id: string }
export interface ApiError { error: 'invalid' | 'unauthorized' | 'not_found' | 'poor' | 'owned' | 'not_owned' }

export type Phase = 'waiting' | 'playing' | 'over'
export type EndReason = 'rules' | 'resign' | 'left' | 'claim' | 'agreed'
export interface GameResult { winner: Side | 'draw'; reason: EndReason; plies: number }
export interface ChatLine { n: number; side: Side; text: string }
export interface Award { coins: number; why: 'ok' | 'capped' | 'short' | 'none' }
export interface PlayerView { name: string; avatar: string; online: boolean; awaySince: number | null; look: Look }
export interface RoomView {
  id: string
  you: Side
  phase: Phase
  locked: boolean
  pin: string | null
  quick: boolean
  players: Partial<Record<Side, PlayerView>>
  game: GameState | null
  lastMove: Move | null
  turnSince: number
  result: GameResult | null
  award: Award | null
  drawOffer: Side | null
  rematch: Side[]
  chat: ChatLine[]
  serverNow: number
}

export type ClientMsg =
  | { t: 'move'; from: number; path: number[] }
  | { t: 'lift'; sq: number | null }
  | { t: 'emote'; e: Emote }
  | { t: 'chat'; text: string }
  | { t: 'resign' }
  | { t: 'offer-draw' }
  | { t: 'answer-draw'; accept: boolean }
  | { t: 'claim' }
  | { t: 'rematch' }
  | { t: 'leave' }

export type ErrorCode = 'illegal' | 'not_your_turn' | 'too_fast' | 'too_long' | 'not_now'

export type ServerMsg =
  | { t: 'view'; view: RoomView }
  | { t: 'lift'; sq: number | null }
  | { t: 'emote'; side: Side; e: Emote }
  | { t: 'error'; code: ErrorCode }

const isSquare = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 63

const PLAIN = ['resign', 'offer-draw', 'claim', 'rematch', 'leave'] as const

export function parseClient(raw: string): ClientMsg | null {
  if (raw.length > MESSAGE_MAX) return null
  let m: unknown
  try {
    m = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof m !== 'object' || m === null || Array.isArray(m)) return null
  const o = m as Record<string, unknown>
  switch (o.t) {
    case 'move':
      if (!isSquare(o.from) || !Array.isArray(o.path) || o.path.length < 1 || o.path.length > 8 || !o.path.every(isSquare)) return null
      return { t: 'move', from: o.from, path: [...o.path] }
    case 'lift':
      return o.sq === null || isSquare(o.sq) ? { t: 'lift', sq: o.sq } : null
    case 'emote':
      return EMOTES.some((x) => x.id === o.e) ? { t: 'emote', e: o.e as Emote } : null
    case 'chat':
      return typeof o.text === 'string' && o.text.length <= CHAT_UNITS_MAX ? { t: 'chat', text: o.text } : null
    case 'answer-draw':
      return typeof o.accept === 'boolean' ? { t: 'answer-draw', accept: o.accept } : null
    default:
      return PLAIN.find((t) => t === o.t) ? ({ t: o.t } as ClientMsg) : null
  }
}
