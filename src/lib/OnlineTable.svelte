<script lang="ts">
  import { tick } from 'svelte'
  import { other } from '../../shared/board'
  import { CPU_LOOK, DEFAULT_EQUIPPED } from '../../shared/catalog'
  import Board from './Board.svelte'
  import Chat from './Chat.svelte'
  import EmoteBar from './EmoteBar.svelte'
  import GameOver from './GameOver.svelte'
  import type { OnlineGame } from './online.svelte'
  import { onlineReason } from './outcome'
  import PlayerBar from './PlayerBar.svelte'
  import { onlinePrize } from './prize'
  import type { Session } from './session.svelte'
  import { looksFor } from './skins'

  let { game, session, onleave }: { game: OnlineGame; session: Session; onleave: () => void } = $props()

  const ASK = {
    resign: { label: 'ยืนยันการยอมแพ้', question: 'ยอมแพ้ตานี้?', yes: 'ยอมแพ้เลย' },
    leave: { label: 'ยืนยันการออกจากห้อง', question: 'ออกตอนนี้จะถือว่ายอมแพ้', yes: 'ออกเลย' },
  }

  let confirming = $state<'resign' | 'leave' | null>(null)
  let resignButton = $state<HTMLButtonElement>()
  let leaveButton = $state<HTMLButtonElement>()

  const focus = (el: HTMLElement) => el.focus()
  const live = $derived(game.outcome === null)
  const foe = $derived(other(game.me))
  const mine = $derived(live && game.state.turn === game.me)
  const offer = $derived(game.view?.drawOffer ?? null)
  const asked = $derived(game.view?.rematch ?? [])
  const gone = $derived(!game.opponent)
  const online = $derived(game.link === 'open')
  const asking = $derived(live && offer === foe)
  const looks = $derived(
    looksFor(game.me, game.view?.players[game.me]?.look ?? DEFAULT_EQUIPPED, game.view?.players[foe]?.look ?? CPU_LOOK),
  )

  let clock = $state(0)
  $effect(() => {
    const t = setInterval(() => clock++, 1000)
    return () => clearInterval(t)
  })
  const claimable = $derived.by(() => {
    void clock
    return game.claimable()
  })
  const away = $derived.by(() => {
    void clock
    return game.awaySeconds()
  })
  const theirStatus = $derived(
    away !== null
      ? 'หลุดการเชื่อมต่อ…'
      : claimable
        ? 'ไม่ได้เดินมา 3 นาทีแล้ว'
        : game.thinking
          ? 'กำลังคิด…'
          : '',
  )
  const note = $derived(
    gone
      ? 'อีกฝ่ายออกจากห้องแล้ว'
      : asked.includes(game.me)
        ? 'รออีกฝ่ายกดเอาอีกตา…'
        : asked.includes(foe)
          ? 'อีกฝ่ายอยากเล่นอีกตา'
          : undefined,
  )

  function confirm(): void {
    const which = confirming
    confirming = null
    if (which === 'resign') game.resign()
    else onleave()
  }

  async function cancel(): Promise<void> {
    const which = confirming
    confirming = null
    await tick()
    ;(which === 'resign' ? resignButton : leaveButton)?.focus()
  }
</script>

<main class="table" inert={!live}>
  <div class="them">
    <PlayerBar
      avatar={game.opponent?.avatar ?? ''}
      name={game.opponent?.name ?? ''}
      status={theirStatus}
      detail={away !== null ? `รออีก ${away} วินาที` : ''}
      bubble={game.bubbles[foe]}
      bubbleId={game.bubbleIds[foe]}
      active={live && !mine}
    />
    {#if claimable}<button class="claim" onclick={() => game.claim()} disabled={!online}>ขอชนะ</button>{/if}
  </div>
  <div class="board" inert={game.link === 'retrying'}>
    {#if game.error}<p class="toast" role="status">{game.error}</p>{/if}
    <Board {game} foe="อีกฝ่าย" {looks} skin={session.equipped.board} />
  </div>
  <div class="you">
    <PlayerBar
      avatar={session.profile?.avatar ?? ''}
      name="{session.profile?.name ?? ''} (คุณ)"
      status={mine ? 'ตาคุณ' : ''}
      bubble={game.bubbles[game.me]}
      bubbleId={game.bubbleIds[game.me]}
      active={mine}
    />
    {#if game.link === 'retrying'}<p class="banner" role="status">กำลังเชื่อมต่อใหม่…</p>{/if}
    <div class="ask" class:controls={asking} role="group" aria-label="คำขอเสมอ">
      <span role="status">{asking ? 'อีกฝ่ายขอเสมอ' : ''}</span>
      {#if asking}
        <button class="yes" onclick={() => game.answerDraw(true)} disabled={!online}>รับ</button>
        <button onclick={() => game.answerDraw(false)} disabled={!online}>ไม่รับ</button>
      {/if}
    </div>
    <div class="talk">
      <EmoteBar onemote={e => game.emote(e)} />
      <Chat {game} myName={session.profile?.name ?? ''} theirName={game.opponent?.name ?? 'อีกฝ่าย'} />
    </div>
    {#if confirming && live}
      <div class="controls confirm" role="group" aria-label={ASK[confirming].label}>
        <span>{ASK[confirming].question}</span>
        <button class="danger" onclick={confirm} disabled={confirming === 'resign' && !online}>{ASK[confirming].yes}</button>
        <button onclick={cancel} {@attach focus}>เล่นต่อ</button>
      </div>
    {:else}
      <div class="controls">
        <button onclick={() => game.offerDraw()} disabled={!live || offer !== null || !online}>
          {offer === game.me ? 'ส่งคำขอเสมอแล้ว…' : 'ขอเสมอ'}
        </button>
        <button bind:this={resignButton} onclick={() => (confirming = 'resign')} disabled={!live}>ยอมแพ้</button>
        <button bind:this={leaveButton} onclick={() => (live ? (confirming = 'leave') : onleave())}>ออก</button>
      </div>
    {/if}
  </div>
</main>
{#if game.outcome && game.view?.result}
  <GameOver
    outcome={game.outcome}
    reason={onlineReason(game.view.result, game.me, game.state)}
    {note}
    prize={onlinePrize(game.view.award)}
    rematchLabel="เอาอีกตา"
    menuLabel="กลับห้องรวม"
    rematchDisabled={gone || asked.includes(game.me) || !online}
    onrematch={() => game.rematch()}
    onmenu={onleave}
  />
{/if}

<style>
  .table {
    display: grid;
    gap: 12px;
    align-content: center;
    width: min(100% - 24px, 640px, max(300px, 100dvh - 280px));
    min-height: 100dvh;
    margin: 0 auto;
    padding: max(12px, env(safe-area-inset-top)) 0 max(16px, env(safe-area-inset-bottom));
  }

  .board {
    position: relative;
  }

  .toast {
    position: absolute;
    top: 8px;
    left: 50%;
    z-index: 3;
    max-width: calc(100% - 16px);
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--ink);
    box-shadow: 0 4px 12px #00000073;
    font-size: 0.9rem;
    font-weight: 600;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .you {
    display: grid;
    gap: 10px;
  }

  .them {
    display: grid;
    gap: 8px;
  }

  .talk {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px;
  }

  .claim,
  .ask .yes {
    justify-self: end;
    min-height: 44px;
    padding: 7px 18px;
    border: 0;
    border-radius: 999px;
    background: var(--glow);
    color: var(--ink);
    font-weight: 700;
  }

  .claim:disabled {
    opacity: 0.4;
  }

  .banner {
    padding: 8px 14px;
    border-radius: 12px;
    background: var(--ink);
    font-weight: 600;
    text-align: center;
  }

  .ask:not(.controls) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .ask span {
    margin-right: auto;
    font-weight: 600;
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
