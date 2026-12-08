<script lang="ts">
  import type { Level } from '../../shared/ai'
  import { CPU_LOOK, DEFAULT_EQUIPPED } from '../../shared/catalog'
  import Cap from './Cap.svelte'
  import { PERSONAS } from './personas'

  let {
    coins,
    onpick,
    ononline,
    onshop,
  }: { coins: number | null; onpick: (level: Level) => void; ononline: () => void; onshop: () => void } = $props()

  const LEVELS: { level: Level; label: string; pips: number }[] = [
    { level: 'easy', label: 'ง่าย', pips: 1 },
    { level: 'medium', label: 'กลาง', pips: 2 },
    { level: 'hard', label: 'ยาก', pips: 3 },
  ]
</script>

<main class="menu">
  {#if coins !== null}<span class="coins">🪙 {coins}</span>{/if}
  <header>
    <div class="caps" aria-hidden="true">
      <span class="cap red"><Cap look={CPU_LOOK} /></span>
      <span class="cap green"><Cap look={DEFAULT_EQUIPPED} king /></span>
    </div>
    <h1>หมากฮอสไทย</h1>
  </header>

  <section aria-labelledby="vs-cpu">
    <h2 id="vs-cpu">เล่นกับคอม</h2>
    <div class="levels">
      {#each LEVELS as l (l.level)}
        <button class="level" onclick={() => onpick(l.level)}>
          <span class="avatar" aria-hidden="true">{PERSONAS[l.level].avatar}</span>
          <span class="text">
            <span class="label">{l.label}</span>
            <span class="name">{PERSONAS[l.level].name}</span>
          </span>
          <span class="pips" aria-hidden="true">
            {#each [1, 2, 3] as n (n)}
              <span class="pip" class:on={n <= l.pips}><Cap look={CPU_LOOK} /></span>
            {/each}
          </span>
        </button>
      {/each}
    </div>
  </section>

  <div class="more">
    <button class="online" onclick={ononline}>เล่นออนไลน์</button>
    <button class="shop" onclick={onshop}>ร้านค้า</button>
  </div>
</main>

<style>
  .menu {
    display: grid;
    align-content: center;
    gap: 28px;
    width: min(100% - 32px, 420px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 40px 0;
    position: relative;
  }

  .coins {
    position: absolute;
    top: max(14px, env(safe-area-inset-top));
    right: 0;
    padding: 4px 12px;
    border-radius: 999px;
    background: #0000002e;
    font-weight: 700;
  }

  header {
    display: grid;
    justify-items: center;
    gap: 6px;
  }

  .caps {
    position: relative;
    width: 128px;
    height: 76px;
  }

  .cap {
    position: absolute;
    width: 66px;
    height: 66px;
    filter: drop-shadow(0 6px 4px #00000066);
  }

  .red {
    left: 6px;
    top: 8px;
    transform: rotate(-14deg);
  }

  .green {
    right: 6px;
    top: 0;
    transform: rotate(9deg);
  }

  h1 {
    font-size: clamp(2.6rem, 12vw, 3.4rem);
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: 0.01em;
    text-shadow:
      0 2px 0 var(--frame),
      0 6px 14px #00000059;
  }

  section {
    display: grid;
    gap: 12px;
  }

  h2 {
    font-size: 1rem;
    font-weight: 600;
    opacity: 0.8;
  }

  .levels {
    display: grid;
    gap: 10px;
  }

  .level {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 16px 10px 10px;
    border: 0;
    border-radius: 18px;
    background:
      linear-gradient(#ffffff14, #0000),
      #0000002e;
    box-shadow:
      inset 0 0 0 1px #ffffff14,
      0 3px 0 #00000040;
    text-align: left;
    transition: transform 0.12s, background 0.12s;
  }

  .level:hover {
    background:
      linear-gradient(#ffffff1f, #0000),
      #00000024;
  }

  .level:active {
    transform: translateY(2px);
    box-shadow:
      inset 0 0 0 1px #ffffff14,
      0 1px 0 #00000040;
  }

  .avatar {
    display: grid;
    place-items: center;
    flex: none;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: var(--text);
    box-shadow: inset 0 -3px 0 #00000026;
    font-size: 30px;
    line-height: 1;
  }

  .text {
    display: grid;
    line-height: 1.25;
  }

  .label {
    font-size: 1.3rem;
    font-weight: 700;
  }

  .name {
    font-size: 0.9rem;
    opacity: 0.75;
  }

  .pips {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }

  .pip {
    width: 18px;
    height: 18px;
    opacity: 0.2;
    filter: grayscale(1);
  }

  .pip.on {
    opacity: 1;
    filter: drop-shadow(0 1px 1px #00000080);
  }

  .online {
    min-height: 56px;
    padding: 14px 16px;
    border: 0;
    border-radius: 18px;
    background: var(--text);
    box-shadow: 0 3px 0 #00000040;
    color: var(--ink);
    font-size: 1.15rem;
    font-weight: 700;
    transition: transform 0.12s;
  }

  .more {
    display: grid;
    justify-items: center;
    gap: 10px;
  }

  .more .online {
    width: 100%;
  }

  .shop {
    min-height: 44px;
    padding: 8px 24px;
    border: 0;
    border-radius: 999px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff1f;
    font-size: 0.95rem;
    font-weight: 600;
  }

  .online:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #00000040;
  }

  @media (prefers-reduced-motion: reduce) {
    .level,
    .online {
      transition: none;
    }
  }
</style>
