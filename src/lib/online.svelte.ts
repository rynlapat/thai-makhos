import { type Side, other } from '../../shared/board'
import type { Emote } from '../../shared/emotes'
import {
  AWAY_MS,
  type ChatLine,
  type ClientMsg,
  type ErrorCode,
  IDLE_CLAIM_MS,
  type PlayerView,
  type RoomView,
  type ServerMsg,
} from '../../shared/protocol'
import { type GameState, type Move, legalMoves, newGame } from '../../shared/rules'
import { type BoardGame, movableFrom, pick, targetsFrom } from './picking'
import { autoEmotes } from './reactions'
import type { Link, LinkStatus } from './socket'

const WAITING = newGame('south')

const ERRORS: Record<ErrorCode, string> = {
  illegal: 'เดินแบบนี้ไม่ได้',
  not_your_turn: 'ยังไม่ถึงตาคุณ',
  too_fast: 'ส่งข้อความถี่เกินไป รอสักครู่',
  too_long: 'ข้อความยาวเกิน 120 ตัวอักษร',
  not_now: 'ทำตอนนี้ไม่ได้',
}

export class OnlineGame implements BoardGame {
  view = $state.raw<RoomView | null>(null)
  link = $state<LinkStatus>('connecting')
  closeCode = $state<number | null>(null)
  selected = $state<number | null>(null)
  partial = $state.raw<number[]>([])
  lifted = $state<number | null>(null)
  bubbles = $state<Record<Side, Emote | null>>({ south: null, north: null })
  bubbleIds = $state<Record<Side, number>>({ south: 0, north: 0 })
  error = $state<string | null>(null)
  muted = $state(false)
  sending = $state(false)

  #link: Link
  #wait: (ms: number) => Promise<void>
  #now: () => number
  #skew = 0
  #nextBubble = 0
  #errorId = 0

  constructor(opts: {
    connect: (onMessage: (m: ServerMsg) => void, onStatus: (s: LinkStatus, code: number | null) => void) => Link
    wait: (ms: number) => Promise<void>
    now: () => number
  }) {
    this.#wait = opts.wait
    this.#now = opts.now
    this.#link = opts.connect(
      m => this.#receive(m),
      (s, code) => {
        this.link = s
        this.closeCode = code
        if (s !== 'open') this.sending = false
      },
    )
  }

  get me(): Side {
    return this.view?.you ?? 'south'
  }

  get state(): GameState {
    return this.view?.game ?? WAITING
  }

  get lastMove(): Move | null {
    return this.view?.lastMove ?? null
  }

  get outcome(): 'win' | 'lose' | 'draw' | null {
    const r = this.view?.result
    if (!r) return null
    return r.winner === 'draw' ? 'draw' : r.winner === this.me ? 'win' : 'lose'
  }

  get opponent(): PlayerView | null {
    return this.view?.players[other(this.me)] ?? null
  }

  get thinking(): boolean {
    return this.#playing() && this.state.turn !== this.me
  }

  get chat(): ChatLine[] {
    const lines = this.view?.chat ?? []
    return this.muted ? lines.filter(l => l.side === this.me) : lines
  }

  movable(): number[] {
    return this.#mine() ? movableFrom(legalMoves(this.state)) : []
  }

  targets(): number[] {
    return this.#mine() ? targetsFrom(legalMoves(this.state), this.selected, this.partial) : []
  }

  click(sq: number): void {
    if (!this.#mine()) return
    const next = pick(legalMoves(this.state), this.selected, this.partial, sq)
    const changed = next.selected !== this.selected
    this.selected = next.selected
    this.partial = next.partial
    if (changed) this.#send({ t: 'lift', sq: next.selected })
    if (next.commit) {
      this.sending = true
      this.#send({ t: 'move', from: next.commit.from, path: next.commit.path })
    }
  }

  emote(e: Emote): void {
    this.#bubble(this.me, e)
    this.#send({ t: 'emote', e })
  }

  say(text: string): void {
    this.#send({ t: 'chat', text })
  }

  resign(): void {
    this.#send({ t: 'resign' })
  }

  offerDraw(): void {
    this.#send({ t: 'offer-draw' })
  }

  answerDraw(accept: boolean): void {
    this.#send({ t: 'answer-draw', accept })
  }

  claim(): void {
    this.#send({ t: 'claim' })
  }

  rematch(): void {
    this.#send({ t: 'rematch' })
  }

  leave(): void {
    this.#send({ t: 'leave' })
    this.#link.close()
  }

  claimable(): boolean {
    const v = this.view
    if (!v || !this.thinking || !this.opponent?.online) return false
    return this.#now() + this.#skew - v.turnSince >= IDLE_CLAIM_MS
  }

  awaySeconds(): number | null {
    const since = this.opponent?.awaySince
    if (since === null || since === undefined) return null
    return Math.max(0, Math.ceil((AWAY_MS - (this.#now() + this.#skew - since)) / 1000))
  }

  #playing(): boolean {
    return this.view?.phase === 'playing'
  }

  #mine(): boolean {
    return !this.sending && this.#playing() && this.state.turn === this.me && this.link === 'open'
  }

  #send(m: ClientMsg): void {
    this.#link.send(m)
  }

  #clearSelection(): void {
    this.selected = null
    this.partial = []
  }

  #receive(m: ServerMsg): void {
    if (m.t === 'view') this.#onView(m.view)
    else if (m.t === 'lift') {
      if (this.#playing() && this.state.turn !== this.me) this.lifted = m.sq
    } else if (m.t === 'emote') this.#bubble(m.side, m.e)
    else {
      if (this.sending && (m.code === 'illegal' || m.code === 'not_your_turn')) {
        this.#clearSelection()
        this.#send({ t: 'lift', sq: null })
      }
      this.sending = false
      const id = ++this.#errorId
      this.error = ERRORS[m.code]
      void this.#wait(2500).then(() => {
        if (this.#errorId === id) this.error = null
      })
    }
  }

  #onView(v: RoomView): void {
    const prev = this.view
    this.#skew = v.serverNow - this.#now()
    const pg = prev?.game
    const moved = !pg || !v.game || v.game.plies !== pg.plies || v.game.turn !== pg.turn || v.phase !== prev.phase
    if (moved) this.sending = false
    if (prev?.phase === 'over' && v.phase === 'playing') this.muted = false
    if (!pg || !v.game || v.game.plies !== pg.plies || v.phase !== prev.phase) {
      this.lifted = null
      this.#clearSelection()
    }
    if (pg && v.game && v.game.plies === pg.plies + 1 && v.lastMove) {
      for (const [side, e] of Object.entries(autoEmotes(pg, v.lastMove)) as [Side, Emote][]) this.#bubble(side, e)
    }
    this.view = v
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
