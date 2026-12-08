<script lang="ts">
  import { MATCH_HINT_MS } from '../../shared/protocol'
  import type { OnlineGame } from './online.svelte'
  import { inviteLink } from './rooms'

  let {
    game,
    quick,
    onleave,
    onroom,
    oncomputer,
  }: { game: OnlineGame; quick: boolean; onleave: () => void; onroom: () => void; oncomputer: () => void } = $props()

  const start = Date.now()
  let now = $state(start)
  let copied = $state(false)

  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 1000)
    return () => clearInterval(t)
  })

  const elapsed = $derived(now - start)
  const clock = $derived(`${Math.floor(elapsed / 60_000)}:${String(Math.floor(elapsed / 1000) % 60).padStart(2, '0')}`)
  const link = $derived(game.view ? inviteLink(location.origin, game.view.id, game.view.pin) : null)

  function copy(): void {
    if (link) navigator.clipboard?.writeText(link).then(() => (copied = true), () => {})
  }
</script>

<main class="waiting">
  <div class="spinner" aria-hidden="true"></div>
  <h1>{quick ? 'กำลังหาคู่เล่น…' : 'รอเพื่อนเข้าห้อง…'}</h1>
  <p class="clock" role="timer" aria-label="เวลาที่รอ {clock}">{clock}</p>

  {#if !quick && game.view}
    {#if game.view.pin}
      <div class="pin">
        <span>รหัสห้อง</span>
        <b>{game.view.pin}</b>
      </div>
    {/if}
    <div class="invite">
      <input readonly value={link} aria-label="ลิงก์ชวนเพื่อน" onfocus={e => e.currentTarget.select()} />
      <button onclick={copy}>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</button>
    </div>
  {/if}

  <div class="actions">
    {#if quick && elapsed >= MATCH_HINT_MS}
      <button class="alt" onclick={onroom}>สร้างห้องแทน</button>
      <button class="alt" onclick={oncomputer}>ไปเล่นกับคอม</button>
    {/if}
    <button onclick={onleave}>{quick ? 'ยกเลิก' : 'ออกจากห้อง'}</button>
  </div>
</main>

<style>
  .waiting {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 16px;
    width: min(100% - 32px, 420px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 32px 0;
    text-align: center;
  }

  .spinner {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    border: 6px solid #fff3df33;
    border-top-color: var(--glow);
    animation: spin 1s linear infinite;
  }

  h1 {
    font-size: 1.6rem;
    font-weight: 800;
  }

  .clock {
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
    opacity: 0.85;
  }

  .pin {
    display: grid;
    gap: 2px;
  }

  .pin span {
    font-weight: 600;
    opacity: 0.8;
  }

  .pin b {
    font-size: 3.2rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.2em;
    line-height: 1.1;
  }

  .invite {
    display: flex;
    gap: 8px;
    width: 100%;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 8px 12px;
    border: 0;
    border-radius: 14px;
    background: #0000002e;
    color: inherit;
    font: inherit;
    font-size: 0.85rem;
  }

  .actions {
    display: grid;
    gap: 10px;
    width: 100%;
  }

  button {
    min-height: 48px;
    padding: 8px 18px;
    border: 0;
    border-radius: 14px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff1f;
  }

  .alt,
  .invite button {
    background: var(--text);
    box-shadow: 0 3px 0 #00000040;
    color: var(--ink);
    font-weight: 700;
  }

  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }
</style>
