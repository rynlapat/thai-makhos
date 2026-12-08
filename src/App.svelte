<script lang="ts">
  import type { Level } from '../shared/ai'
  import Board from './lib/Board.svelte'
  import { workerMover } from './lib/ai-client'
  import EmoteBar from './lib/EmoteBar.svelte'
  import GameOver from './lib/GameOver.svelte'
  import { LocalGame } from './lib/local.svelte'
  import Menu from './lib/Menu.svelte'
  import { PERSONAS, PLAYER } from './lib/personas'
  import PlayerBar from './lib/PlayerBar.svelte'

  const mover = workerMover()
  const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

  let game = $state<LocalGame | null>(null)
  let level = $state<Level>('easy')
  let confirming = $state(false)

  function play(l: Level): void {
    level = l
    confirming = false
    game = new LocalGame({ level: l, mover, rng: Math.random, wait })
    game.start()
  }

  function resign(): void {
    confirming = false
    game?.resign()
  }

  function rematch(): void {
    confirming = false
    game?.rematch()
  }

  function toMenu(): void {
    confirming = false
    game = null
  }
</script>

{#if game}
  {@const live = game.outcome === null}
  <main class="table">
    <div class="them">
      <PlayerBar
        avatar={PERSONAS[level].avatar}
        name={PERSONAS[level].name}
        status={game.thinking ? 'กำลังคิด…' : ''}
        bubble={game.bubbles.north}
        active={live && game.state.turn === 'north'}
      />
    </div>
    <div class="board">
      <Board {game} />
    </div>
    <div class="you">
      <PlayerBar
        avatar={PLAYER.avatar}
        name={PLAYER.name}
        status={live && game.state.turn === 'south' ? 'ตาคุณ' : ''}
        bubble={game.bubbles.south}
        active={live && game.state.turn === 'south'}
      />
      <EmoteBar onemote={e => game?.emote(e)} />
      {#if confirming && live}
        <div class="controls confirm" role="group" aria-label="ยืนยันการยอมแพ้">
          <span>ยอมแพ้ตานี้?</span>
          <button class="danger" onclick={resign}>ยอมแพ้เลย</button>
          <button onclick={() => (confirming = false)}>เล่นต่อ</button>
        </div>
      {:else}
        <div class="controls">
          <button onclick={() => (confirming = true)} disabled={!live}>ยอมแพ้</button>
          <button onclick={toMenu}>เมนู</button>
        </div>
      {/if}
    </div>
  </main>
  {#if game.outcome}
    <GameOver outcome={game.outcome} onrematch={rematch} onmenu={toMenu} />
  {/if}
{:else}
  <Menu onpick={play} />
{/if}

<style>
  .table {
    display: grid;
    gap: 12px;
    align-content: center;
    width: min(100% - 24px, 640px);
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
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-height: 40px;
  }

  .controls button {
    padding: 7px 16px;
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

  @media (min-width: 900px) {
    .table {
      width: clamp(360px, 100dvh - 280px, 640px);
    }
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
</style>
