<script lang="ts">
  import { tick, untrack } from 'svelte'
  import type { Level } from '../shared/ai'
  import { CPU_LOOK } from '../shared/catalog'
  import type { GameState } from '../shared/rules'
  import Board from './lib/Board.svelte'
  import { workerMover } from './lib/ai-client'
  import EmoteBar from './lib/EmoteBar.svelte'
  import GameOver from './lib/GameOver.svelte'
  import Identity from './lib/Identity.svelte'
  import { LocalGame } from './lib/local.svelte'
  import Menu from './lib/Menu.svelte'
  import OnlinePlay from './lib/OnlinePlay.svelte'
  import { outcomeReason } from './lib/outcome'
  import { PERSONAS, PLAYER } from './lib/personas'
  import PlayerBar from './lib/PlayerBar.svelte'
  import { cpuPrize } from './lib/prize'
  import { parseInvite } from './lib/rooms'
  import { browserStorage, Session } from './lib/session.svelte'
  import Shop from './lib/Shop.svelte'
  import { looksFor } from './lib/skins'

  const mover = workerMover()
  const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
  const ASK = {
    resign: { label: 'ยืนยันการยอมแพ้', question: 'ยอมแพ้ตานี้?', yes: 'ยอมแพ้เลย' },
    menu: { label: 'ยืนยันการออกจากเกม', question: 'ออกจากเกมนี้?', yes: 'ออกเลย' },
  }

  const session = new Session({
    fetch: (...a) => fetch(...a),
    storage: browserStorage(() => localStorage),
  })
  void session.refresh()
  const opened = parseInvite(location.hash)
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  let invite = $state(opened)
  let online = $state(opened !== null)
  let notice = $state<string | null>(null)
  let shopping = $state(false)
  let bonus = $state(false)
  const needsIdentity = $derived(session.needsName || ((online || shopping) && !session.token))

  $effect(() => {
    if (!session.token) return
    untrack(() =>
      session.checkIn().then(n => {
        if (n > 0) bonus = true
      }),
    )
  })

  $effect(() => {
    if (!bonus) return
    const t = setTimeout(() => (bonus = false), 3000)
    return () => clearTimeout(t)
  })

  $effect(() => {
    if (online && !needsIdentity) invite = null
  })

  let game = $state<LocalGame | null>(null)
  let level = $state<Level>('easy')
  let confirming = $state<'resign' | 'menu' | null>(null)
  let resignButton = $state<HTMLButtonElement>()
  let menuButton = $state<HTMLButtonElement>()
  let prize = $state<string | null>(null)
  let reported: GameState | null = null

  $effect(() => {
    if (!game || game.outcome !== 'win' || game.state === reported) return
    const s = game.state
    const l = level
    reported = s
    prize = null
    untrack(() =>
      session.reportCpuWin(l).then(n => {
        if (reported === s) prize = cpuPrize(n, l, session.token !== null)
      }),
    )
  })

  const focus = (el: HTMLElement) => el.focus()

  function play(l: Level): void {
    level = l
    confirming = null
    game = new LocalGame({ level: l, mover, rng: Math.random, wait })
    game.start()
  }

  function offline(): void {
    online = false
    shopping = false
    invite = null
    notice = null
  }

  function confirm(): void {
    const which = confirming
    confirming = null
    if (which === 'resign') game?.resign()
    else leave()
  }

  async function cancel(): Promise<void> {
    const which = confirming
    confirming = null
    await tick()
    ;(which === 'resign' ? resignButton : menuButton)?.focus()
  }

  function rematch(): void {
    confirming = null
    game?.rematch()
  }

  function leave(): void {
    confirming = null
    if (game && game.outcome === null) game.resign()
    game = null
  }
</script>

{#if game}
  {@const live = game.outcome === null}
  <main class="table" inert={!live}>
    <div class="them">
      <PlayerBar
        avatar={PERSONAS[level].avatar}
        name={PERSONAS[level].name}
        status={game.thinking ? 'กำลังคิด…' : ''}
        bubble={game.bubbles.north}
        bubbleId={game.bubbleIds.north}
        active={live && game.state.turn === 'north'}
      />
    </div>
    <div class="board">
      <Board {game} looks={looksFor('south', session.equipped, CPU_LOOK)} skin={session.equipped.board} />
    </div>
    <div class="you">
      <PlayerBar
        avatar={PLAYER.avatar}
        name={PLAYER.name}
        status={live && game.state.turn === 'south' ? 'ตาคุณ' : ''}
        bubble={game.bubbles.south}
        bubbleId={game.bubbleIds.south}
        active={live && game.state.turn === 'south'}
      />
      <EmoteBar onemote={e => game?.emote(e)} />
      {#if confirming && live}
        <div class="controls confirm" role="group" aria-label={ASK[confirming].label}>
          <span>{ASK[confirming].question}</span>
          <button class="danger" onclick={confirm}>{ASK[confirming].yes}</button>
          <button onclick={cancel} {@attach focus}>เล่นต่อ</button>
        </div>
      {:else}
        <div class="controls">
          <button bind:this={resignButton} onclick={() => (confirming = 'resign')} disabled={!live}>ยอมแพ้</button>
          <button bind:this={menuButton} onclick={() => (live ? (confirming = 'menu') : leave())}>เมนู</button>
        </div>
      {/if}
    </div>
  </main>
  {#if game.outcome}
    <GameOver
      outcome={game.outcome}
      reason={outcomeReason(game.state, game.resigned)}
      prize={game.outcome === 'win' ? prize : null}
      onrematch={rematch}
      onmenu={leave}
    />
  {/if}
{:else if needsIdentity}
  <Identity {session} {notice} onback={offline} />
{:else if online}
  <OnlinePlay {session} {invite} onexit={offline} oncomputer={() => (offline(), play(level))} onexpired={t => (notice = t)} />
{:else if shopping}
  <Shop {session} onclose={() => (shopping = false)} />
{:else}
  <Menu
    coins={session.wallet?.coins ?? null}
    onpick={play}
    ononline={() => (online = true)}
    onshop={() => (shopping = true)}
  />
{/if}
{#if bonus}<p class="bonus" role="status">โบนัสรายวัน +20 🪙</p>{/if}

<style>
  .bonus {
    position: fixed;
    top: max(16px, env(safe-area-inset-top));
    left: 50%;
    z-index: 20;
    padding: 8px 18px;
    border-radius: 999px;
    background: var(--text);
    box-shadow: 0 6px 16px #00000073;
    color: var(--ink);
    font-weight: 700;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .table {
    display: grid;
    gap: 12px;
    align-content: center;
    width: min(100% - 24px, 640px, max(300px, 100dvh - 280px));
    min-height: 100dvh;
    margin: 0 auto;
    padding: max(12px, env(safe-area-inset-top)) 0 max(16px, env(safe-area-inset-bottom));
  }

  .you {
    display: grid;
    gap: 10px;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-height: 40px;
  }

  .controls button {
    min-height: 44px;
    padding: 7px 18px;
    border: 0;
    border-radius: 999px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff1f;
    font-size: 0.92rem;
  }

  .controls button:disabled {
    opacity: 0.4;
  }

  .confirm span {
    margin-right: auto;
    font-weight: 600;
  }

  .controls .danger {
    background: var(--cap-north);
    box-shadow: inset 0 -2px 0 var(--cap-north-rim);
    font-weight: 700;
  }

  @media (min-width: 1280px) {
    .table {
      grid-template-columns: minmax(0, 1fr) min(640px, 100dvh - 64px) minmax(0, 1fr);
      align-items: stretch;
      gap: 28px;
      width: auto;
      padding: 32px;
    }

    .them {
      align-self: start;
      justify-self: end;
      width: min(100%, 280px);
    }

    .you {
      align-self: end;
      justify-self: start;
      width: min(100%, 300px);
    }
  }

  @media (orientation: landscape) and (max-height: 520px) {
    .table {
      grid-template-columns: minmax(0, 1fr) calc(100dvh - 24px) minmax(0, 1fr);
      align-items: stretch;
      gap: 12px;
      width: auto;
      padding: 12px max(12px, env(safe-area-inset-right)) 12px max(12px, env(safe-area-inset-left));
    }

    .them {
      align-self: start;
    }

    .you {
      align-self: end;
    }

    .you :global(.emotes) {
      grid-template-columns: repeat(3, 1fr);
    }
  }
</style>
