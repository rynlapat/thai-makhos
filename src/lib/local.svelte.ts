import type { Level } from '../../shared/ai'
import type { Side } from '../../shared/board'
import { type GameState, type Move, applyMove, legalMoves, newGame, result } from '../../shared/rules'
import type { Mover } from './ai-client'
import type { Emote } from '../../shared/emotes'
import { answerEmote, autoEmotes } from './reactions'

const startsWith = (path: number[], prefix: number[]): boolean => prefix.every((x, i) => path[i] === x)
const ascending = (xs: number[]): number[] => [...new Set(xs)].sort((a, b) => a - b)

export class LocalGame {
  state = $state.raw<GameState>(newGame('south'))
  selected = $state<number | null>(null)
  partial = $state.raw<number[]>([])
  lifted = $state<number | null>(null)
  thinking = $state(false)
  bubbles = $state<Record<Side, Emote | null>>({ south: null, north: null })
  bubbleIds = $state<Record<Side, number>>({ south: 0, north: 0 })
  lastMove = $state.raw<Move | null>(null)
  resigned = $state(false)

  #level: Level
  #mover: Mover
  #rng: () => number
  #wait: (ms: number) => Promise<void>
  #given: GameState | undefined
  #gen = 0
  #nextBubble = 0

  constructor(opts: { level: Level; mover: Mover; rng: () => number; wait: (ms: number) => Promise<void>; state?: GameState }) {
    this.#level = opts.level
    this.#mover = opts.mover
    this.#rng = opts.rng
    this.#wait = opts.wait
    this.#given = opts.state
    if (opts.state) this.state = opts.state
  }

  get outcome(): 'win' | 'lose' | 'draw' | null {
    if (this.resigned) return 'lose'
    const r = result(this.state)
    return r === 'south' ? 'win' : r === 'north' ? 'lose' : r
  }

  start(): void {
    this.state = this.#given ?? newGame(this.#rng() < 0.5 ? 'south' : 'north')
    this.#next()
  }

  movable(): number[] {
    if (this.state.turn !== 'south' || this.thinking || this.outcome !== null) return []
    return ascending(legalMoves(this.state).map(m => m.from))
  }

  targets(): number[] {
    if (this.selected === null) return this.movable()
    return ascending(this.#candidates().filter(m => m.path.length > this.partial.length).map(m => m.path[this.partial.length]))
  }

  click(sq: number): void {
    if (this.movable().length === 0) return
    if (this.selected !== null && this.targets().includes(sq)) {
      this.partial = [...this.partial, sq]
      const matching = this.#candidates()
      if (matching.length === 1) this.#play(matching[0])
      return
    }
    this.selected = sq !== this.selected && this.movable().includes(sq) ? sq : null
    this.partial = []
  }

  emote(e: Emote): void {
    this.#bubble('south', e)
    const gen = this.#gen
    void this.#wait(600).then(() => {
      if (gen !== this.#gen) return
      const reply = answerEmote(e, this.#rng)
      if (reply) this.#bubble('north', reply)
    })
  }

  resign(): void {
    this.#gen++
    this.resigned = true
    this.#reset()
  }

  rematch(): void {
    this.#gen++
    this.#given = undefined
    this.resigned = false
    this.lastMove = null
    this.bubbles = { south: null, north: null }
    this.#reset()
    this.start()
  }

  #reset(): void {
    this.selected = null
    this.partial = []
    this.lifted = null
    this.thinking = false
  }

  #candidates(): Move[] {
    return legalMoves(this.state).filter(m => m.from === this.selected && startsWith(m.path, this.partial))
  }

  #play(move: Move): void {
    const before = this.state
    this.state = applyMove(before, move)
    this.lastMove = move
    this.#reset()
    for (const [side, e] of Object.entries(autoEmotes(before, move)) as [Side, Emote][]) this.#bubble(side, e)
    this.#next()
  }

  #next(): void {
    if (this.state.turn === 'north' && result(this.state) === null) void this.#computer()
  }

  async #computer(): Promise<void> {
    const gen = this.#gen
    this.thinking = true
    const s = this.state
    const pick = this.#mover(s, this.#level).catch(() => {
      const moves = legalMoves(s)
      return moves[Math.floor(this.#rng() * moves.length)]
    })
    const [move] = await Promise.all([pick, this.#wait(500 + this.#rng() * 1000)])
    if (gen !== this.#gen) return
    this.lifted = move.from
    await this.#wait(400)
    if (gen !== this.#gen) return
    this.#play(move)
  }

  #bubble(side: Side, e: Emote): void {
    const id = ++this.#nextBubble
    this.bubbleIds[side] = id
    this.bubbles[side] = e
    void this.#wait(2500).then(() => {
      if (this.bubbleIds[side] === id) this.bubbles[side] = null
    })
  }
}
