import { type Side, other } from '../../shared/board'
import { type GameState, type Move, applyMove } from '../../shared/rules'
import type { Emote } from '../../shared/emotes'

export function autoEmotes(before: GameState, move: Move): Partial<Record<Side, Emote>> {
  const mover = before.turn
  if (move.captured.length >= 2) return { [mover]: 'laugh', [other(mover)]: 'shock' }
  const end = move.path[move.path.length - 1]
  if (!before.board[move.from]?.king && applyMove(before, move).board[end]?.king) return { [mover]: 'thumbs' }
  return {}
}

const REPLY: Record<Emote, Emote> = { laugh: 'laugh', shock: 'laugh', thumbs: 'wai', think: 'think', wai: 'wai', slam: 'shock' }

export const answerEmote = (e: Emote, rng: () => number): Emote | null => (rng() < 0.6 ? REPLY[e] : null)
