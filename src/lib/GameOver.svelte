<script lang="ts">
  let {
    outcome,
    reason,
    note,
    prize = null,
    rematchLabel = 'เล่นอีกตา',
    rematchDisabled = false,
    menuLabel = 'กลับเมนู',
    onrematch,
    onmenu,
  }: {
    outcome: 'win' | 'lose' | 'draw'
    reason: string | null
    note?: string
    prize?: string | null
    rematchLabel?: string
    rematchDisabled?: boolean
    menuLabel?: string
    onrematch: () => void
    onmenu: () => void
  } = $props()

  const HEADINGS = { win: 'ชนะแล้ว! 🎉', lose: 'แพ้แล้ว', draw: 'เสมอ' }
  let shown = $state(false)
  let primary: HTMLButtonElement
  let menu: HTMLButtonElement

  $effect(() => {
    const t = setTimeout(() => (shown = true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1050)
    return () => clearTimeout(t)
  })

  $effect(() => {
    if (shown) (rematchDisabled ? menu : primary).focus()
  })
</script>

<div class="veil">
  <div
    class="card {outcome}"
    role="dialog"
    aria-modal="true"
    aria-labelledby="game-over-title"
    aria-describedby="game-over-reason"
    inert={!shown}
  >
    <div class="head">
      <h2 id="game-over-title">{HEADINGS[outcome]}</h2>
      {#if reason}<p id="game-over-reason">{reason}</p>{/if}
      {#if prize}<p class="prize">🪙 {prize}</p>{/if}
    </div>
    <div class="actions">
      {#if note}<p class="note" role="status">{note}</p>{/if}
      <button class="primary" onclick={onrematch} disabled={rematchDisabled} bind:this={primary}>{rematchLabel}</button>
      <button onclick={onmenu} bind:this={menu}>{menuLabel}</button>
    </div>
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 10;
    display: grid;
    place-items: center;
    padding: 20px;
    background: #2a170bb3;
    animation: show 0.35s ease-out 0.6s both;
  }

  .card {
    display: grid;
    gap: 22px;
    width: min(100%, 340px);
    padding: 30px 24px 24px;
    border-radius: 22px;
    background:
      var(--grain),
      linear-gradient(var(--page-from), var(--page-to));
    box-shadow:
      inset 0 0 0 6px var(--frame),
      inset 0 0 0 7px #ffffff1a,
      0 24px 50px #0000008c;
    text-align: center;
    animation: rise 0.45s cubic-bezier(0.25, 1.4, 0.5, 1) 0.6s both;
  }

  h2 {
    font-size: 2.1rem;
    font-weight: 800;
    line-height: 1.2;
    text-shadow: 0 2px 0 #00000059;
  }

  .head {
    display: grid;
    gap: 6px;
  }

  p {
    font-size: 0.95rem;
    opacity: 0.8;
    text-wrap: balance;
  }

  .win h2 {
    color: #ffe39a;
  }

  .actions {
    display: grid;
    gap: 10px;
  }

  button {
    height: 50px;
    border: 0;
    border-radius: 14px;
    background: #ffffff1f;
    box-shadow: 0 3px 0 #00000040;
    font-size: 1.05rem;
    font-weight: 600;
  }

  .primary {
    background: var(--text);
    color: var(--ink);
    font-weight: 700;
  }

  .prize {
    font-weight: 700;
    color: #ffe39a;
    opacity: 1;
  }

  .note {
    font-weight: 600;
    opacity: 1;
  }

  button:disabled {
    opacity: 0.5;
  }

  button:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #00000040;
  }

  @keyframes show {
    from {
      opacity: 0;
    }
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(24px) scale(0.92);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .veil,
    .card {
      animation: none;
    }
  }
</style>
