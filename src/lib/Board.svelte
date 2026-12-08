<script lang="ts">
  import { untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import { type Board, type Side, colOf, isDark, rowOf } from '../../shared/board'
  import { type GameState, type Move, legalMoves } from '../../shared/rules'
  import type { Look } from '../../shared/catalog'
  import Burst from './Burst.svelte'
  import Cap from './Cap.svelte'
  import type { BoardGame } from './picking'
  import { boardVars, moverEffect } from './skins'

  let { game, foe = 'คอม', looks, skin }: { game: BoardGame; foe?: string; looks: Record<Side, Look>; skin: string } = $props()

  type Token = { id: number; sq: number; side: Side; king: boolean; delay: number }

  const HOP = 200
  const SQUARES = Array.from({ length: 64 }, (_, i) => i)
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const at = (s: number) => (game.me === 'north' ? 63 - s : s)
  const place = (s: number) => `translate(${colOf(at(s)) * 100}%, ${rowOf(at(s)) * 100}%)`

  let tokens = $state<Token[]>([])
  let mover = $state<number | null>(null)
  let seen: GameState | null = null
  let ids = 0
  let cut = false
  const els = new Map<number, HTMLElement>()

  const movable = $derived(game.movable())
  const targets = $derived(game.selected === null ? [] : game.targets())
  const forced = $derived(movable.length > 0 && legalMoves(game.state)[0].captured.length > 0)
  const last = $derived(game.lastMove ? [game.lastMove.from, game.lastMove.path[game.lastMove.path.length - 1]] : [])
  const trail = $derived(game.selected === null ? [] : [game.selected, ...game.partial])
  const particle = $derived(moverEffect(game.state, game.lastMove, looks))

  const fresh = (board: Board): Token[] =>
    board.flatMap((p, sq) => (p ? [{ id: ids++, sq, side: p.side, king: p.king, delay: 0 }] : []))

  const matches = (board: Board): boolean =>
    tokens.length === board.filter(Boolean).length &&
    tokens.every(t => board[t.sq]?.side === t.side && board[t.sq]?.king === t.king)

  function sync(s: GameState, m: Move | null): void {
    const prev = seen
    seen = s
    const t = m && prev && s.plies === prev.plies + 1 ? tokens.find(x => x.sq === m.from) : undefined
    cut = !t
    if (m && t) {
      const end = m.path[m.path.length - 1]
      const quick = still()
      for (const x of tokens) {
        const i = m.captured.indexOf(x.sq)
        if (i >= 0) x.delay = quick ? 0 : i * HOP + HOP / 2
      }
      tokens = tokens.filter(x => !m.captured.includes(x.sq))
      t.sq = end
      t.king = s.board[end]?.king ?? false
      mover = t.id
      if (!quick) {
        els.get(t.id)?.animate(
          [m.from, ...m.path].map(q => ({ transform: place(q), easing: 'ease-in-out' })),
          { duration: HOP * m.path.length },
        )
      }
    }
    if (!matches(s.board)) {
      cut = true
      tokens = fresh(s.board)
      mover = null
    }
  }

  $effect.pre(() => {
    const s = game.state
    const m = game.lastMove
    untrack(() => sync(s, m))
  })

  function label(s: number): string {
    const p = game.state.board[s]
    const parts = [`แถว ${rowOf(at(s)) + 1} คอลัมน์ ${colOf(at(s)) + 1}`]
    if (p) parts.push(`${p.side === game.me ? 'หมากของคุณ' : `หมากของ${foe}`}${p.king ? ' ฮอส' : ''}`)
    if (game.selected === s) parts.push('เลือกอยู่')
    else if (movable.includes(s)) parts.push('เดินได้')
    if (targets.includes(s)) parts.push('ลงได้')
    return parts.join(' ')
  }

  const gone = (t: Token) => ({ delay: t.delay, duration: cut || still() ? 0 : 260 })

  const register = (id: number) => (el: HTMLElement) => {
    els.set(id, el)
    return () => {
      if (els.get(id) === el) els.delete(id)
    }
  }
</script>

<div class="frame" style={boardVars(skin)}>
  <div class="board">
    {#each SQUARES as d (d)}
      {@const s = at(d)}
      {#if isDark(s)}
        <button
          class="sq dark"
          class:last={last.includes(s)}
          class:trail={trail.includes(s)}
          aria-label={label(s)}
          aria-pressed={game.selected === s ? true : undefined}
          onclick={() => game.click(s)}
        >
          {#if targets.includes(s)}<span class="dot"></span>{/if}
        </button>
      {:else}
        <div class="sq light"></div>
      {/if}
    {/each}
    <div class="caps" aria-hidden="true">
      {#each tokens as t (t.id)}
        <div
          class="slot"
          class:top={t.id === mover || game.lifted === t.sq}
          style:transform={place(t.sq)}
          out:fade={gone(t)}
          {@attach register(t.id)}
        >
          <div
            class="body"
            class:can={movable.includes(t.sq)}
            class:forced={forced && movable.includes(t.sq)}
            class:selected={game.selected === t.sq}
            class:lifted={game.lifted === t.sq}
          >
            <Cap look={looks[t.side]} king={t.king} />
          </div>
        </div>
      {/each}
    </div>
    {#key game.state.plies}
      {#if particle && game.lastMove && !still()}
        <Burst {particle} at={game.lastMove.path} flip={game.me === 'north'} />
      {/if}
    {/key}
  </div>
</div>

<style>
  .frame {
    padding: clamp(6px, 2.2%, 14px);
    border-radius: 12px;
    background:
      linear-gradient(#ffffff14, #0000 30%, #00000026),
      var(--frame);
    box-shadow:
      inset 0 1px 0 #ffffff1f,
      inset 0 -2px 0 #00000040,
      0 14px 30px #00000073,
      0 3px 6px #0000004d;
  }

  .board {
    position: relative;
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    aspect-ratio: 1;
    border-radius: 5px;
    overflow: hidden;
    box-shadow: inset 0 0 0 1px #00000040;
  }

  .sq {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    min-width: 0;
  }

  .light {
    background: var(--board-light);
  }

  .dark {
    padding: 0;
    border: 0;
    border-radius: 0;
    background: var(--board-dark);
  }

  .dark:focus-visible {
    outline: 3px solid var(--glow);
    outline-offset: -3px;
  }

  .last {
    box-shadow: inset 0 0 0 100vmax var(--last);
  }

  .trail {
    box-shadow:
      inset 0 0 0 3px var(--glow),
      inset 0 0 0 100vmax var(--last);
  }

  .dot {
    width: 30%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--hint);
    box-shadow: 0 1px 2px #00000059;
  }

  .caps {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .slot {
    position: absolute;
    top: 0;
    left: 0;
    width: 12.5%;
    height: 12.5%;
    padding: 1.1%;
    z-index: 1;
  }

  .top {
    z-index: 2;
  }

  .body {
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 2px 1.5px #00000080);
    transition:
      transform 0.18s ease-out,
      filter 0.18s ease-out;
  }

  .can {
    filter: drop-shadow(0 0 2px var(--glow)) drop-shadow(0 0 7px var(--glow)) drop-shadow(0 2px 1.5px #00000080);
  }

  .forced {
    animation: pulse 1.1s ease-in-out infinite;
  }

  .selected {
    transform: translateY(-3px) scale(1.06);
    filter: drop-shadow(0 0 2px var(--glow)) drop-shadow(0 0 6px var(--glow)) drop-shadow(0 5px 3px #00000066);
    animation: none;
  }

  .lifted {
    transform: translateY(-6px) scale(1.14);
    filter: drop-shadow(0 8px 5px #00000073);
  }

  @keyframes pulse {
    50% {
      filter: drop-shadow(0 0 3px var(--glow)) drop-shadow(0 0 10px var(--glow)) drop-shadow(0 2px 1.5px #00000080);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .body {
      transition: none;
    }

    .forced {
      animation: none;
      filter: drop-shadow(0 0 2px var(--glow)) drop-shadow(0 0 5px var(--glow)) drop-shadow(0 2px 1.5px #00000080);
    }
  }
</style>
