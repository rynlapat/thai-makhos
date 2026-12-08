<script lang="ts">
  import { untrack } from 'svelte'
  import {
    BOARDS,
    boardItem,
    COLOURS,
    EFFECTS,
    effectItem,
    type Equipped,
    owns,
    PIECES,
    pieceItem,
  } from '../../shared/catalog'
  import Burst from './Burst.svelte'
  import Cap from './Cap.svelte'
  import type { Session } from './session.svelte'
  import { boardVars } from './skins'

  let { session, onclose }: { session: Session; onclose: () => void } = $props()

  type Offer = { item: string | null; name: string; price: number; change: Partial<Equipped>; worn: boolean }

  const TABS = [
    { id: 'board', label: 'กระดาน' },
    { id: 'piece', label: 'หมาก' },
    { id: 'effect', label: 'เอฟเฟกต์' },
  ] as const
  const OFFLINE = 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง'
  const BUY_ERRORS = { poor: 'เหรียญไม่พอ', owned: 'มีของชิ้นนี้แล้ว', offline: OFFLINE }
  const PREVIEW = Array.from({ length: 16 }, (_, i) => (Math.floor(i / 4) + (i % 4)) % 2 === 1)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  let tab = $state<(typeof TABS)[number]['id']>('board')
  let asking = $state<Offer | null>(null)
  let busy = $state(false)
  let message = $state<string | null>(null)
  let beat = $state(0)

  const coins = $derived(session.wallet?.coins ?? null)
  const worn = $derived(session.equipped)
  const has = (item: string | null) => item === null || owns(session.wallet?.owned ?? [], item)
  const focus = (el: HTMLElement) => el.focus()

  untrack(() => void session.loadWallet())

  $effect(() => {
    if (tab !== 'effect' || still) return
    const t = setInterval(() => beat++, 1600)
    return () => clearInterval(t)
  })

  function ask(o: Offer): void {
    message = null
    asking = o
  }

  async function buy(): Promise<void> {
    if (!asking?.item) return
    busy = true
    const r = await session.buy(asking.item)
    busy = false
    asking = null
    message = r === 'ok' ? null : BUY_ERRORS[r]
  }

  async function wear(change: Partial<Equipped>): Promise<void> {
    message = null
    const r = await session.equip(change)
    if (r === 'ok') return
    message = r === 'not_owned' ? 'ยังไม่มีของชิ้นนี้' : OFFLINE
    if (r === 'not_owned') void session.loadWallet()
  }
</script>

{#snippet action(o: Offer)}
  {#if o.worn}
    <button disabled>ใส่อยู่</button>
  {:else if has(o.item)}
    <button onclick={() => wear(o.change)}>ใส่</button>
  {:else if coins !== null && coins < o.price}
    <button disabled>เหรียญไม่พอ</button>
  {:else}
    <button class="buy" onclick={() => ask(o)}>ซื้อ</button>
  {/if}
{/snippet}

{#snippet sample(particle: string | null)}
  <div class="sample" style={boardVars(worn.board)}>
    <div class="cell"><Cap look={worn} /></div>
    {#if particle && !still}
      <div class="spray">
        {#key beat}<Burst {particle} at={[27]} flip={false} />{/key}
      </div>
    {/if}
  </div>
{/snippet}

<main class="shop">
  <header>
    <h1>ร้านค้า</h1>
    {#if coins !== null}<span class="coins">🪙 {coins}</span>{/if}
    <button class="back" onclick={onclose}>กลับ</button>
  </header>

  <div class="tabs">
    {#each TABS as t (t.id)}
      <button aria-pressed={tab === t.id} onclick={() => (tab = t.id)}>{t.label}</button>
    {/each}
  </div>

  <p class="message" role="status">{message ?? ''}</p>

  <div class="grid">
    {#if tab === 'board'}
      {#each BOARDS as b (b.id)}
        <article class="card">
          <div class="preview" style={boardVars(b.id)} aria-hidden="true">
            {#each PREVIEW as dark, i (i)}<span class:dark></span>{/each}
          </div>
          <h2>{b.name}</h2>
          <p class="price">{b.price ? `🪙 ${b.price}` : 'ฟรี'}</p>
          {@render action({ item: boardItem(b.id), name: b.name, price: b.price, change: { board: b.id }, worn: worn.board === b.id })}
        </article>
      {/each}
    {:else if tab === 'piece'}
      {#each PIECES as p (p.id)}
        <article class="card">
          <h2>{p.name}</h2>
          <div class="colours">
            {#each p.colours as c (c)}
              {@const item = pieceItem(p.id, c)}
              {@const price = p.free.includes(c) ? 0 : p.price}
              <div class="colour">
                <span class="cap"><Cap look={{ piece: p.id, colour: c, effect: null }} /></span>
                <span class="name">{COLOURS[c].name}</span>
                <span class="price">{has(item) ? '' : `🪙 ${price}`}</span>
                {@render action({
                  item,
                  name: `${p.name}สี${COLOURS[c].name}`,
                  price,
                  change: { piece: p.id, colour: c },
                  worn: worn.piece === p.id && worn.colour === c,
                })}
              </div>
            {/each}
          </div>
        </article>
      {/each}
    {:else}
      <article class="card">
        {@render sample(null)}
        <h2>ไม่ใส่เอฟเฟกต์</h2>
        <p class="price">ฟรี</p>
        {@render action({ item: null, name: 'ไม่ใส่เอฟเฟกต์', price: 0, change: { effect: null }, worn: worn.effect === null })}
      </article>
      {#each EFFECTS as e (e.id)}
        <article class="card">
          {@render sample(e.particle)}
          <h2>{e.name}</h2>
          <p class="price">🪙 {e.price}</p>
          {@render action({ item: effectItem(e.id), name: e.name, price: e.price, change: { effect: e.id }, worn: worn.effect === e.id })}
        </article>
      {/each}
    {/if}
  </div>

  {#if asking}
    <div class="ask" role="group" aria-label="ยืนยันการซื้อ">
      <span>ซื้อ{asking.name} ราคา {asking.price} เหรียญ?</span>
      <button class="buy" onclick={buy} disabled={busy}>ซื้อเลย</button>
      <button onclick={() => (asking = null)} {@attach focus}>ไม่ซื้อ</button>
    </div>
  {/if}
</main>

<style>
  .shop {
    display: grid;
    align-content: start;
    gap: 14px;
    width: min(100% - 24px, 1200px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: max(16px, env(safe-area-inset-top)) 0 120px;
  }

  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h1 {
    margin-right: auto;
    font-size: 1.8rem;
    font-weight: 800;
    text-shadow: 0 2px 0 var(--frame);
  }

  .coins {
    padding: 4px 12px;
    border-radius: 999px;
    background: #0000002e;
    font-weight: 700;
  }

  button {
    min-height: 40px;
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff1f;
    font-size: 0.9rem;
    font-weight: 600;
  }

  button:disabled {
    opacity: 0.5;
  }

  .buy {
    background: var(--text);
    color: var(--ink);
    font-weight: 700;
  }

  .buy:disabled {
    opacity: 0.6;
  }

  .tabs {
    display: flex;
    gap: 8px;
  }

  .tabs button {
    flex: 1;
    max-width: 160px;
  }

  .tabs [aria-pressed='true'] {
    background: var(--text);
    color: var(--ink);
  }

  .message {
    min-height: 1.5em;
    font-weight: 600;
    color: var(--glow);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(160px, 100%), 1fr));
    gap: 12px;
  }

  .card {
    display: grid;
    align-content: start;
    gap: 8px;
    max-width: 220px;
    padding: 12px;
    border-radius: 16px;
    background:
      linear-gradient(#ffffff14, #0000),
      #0000002e;
    box-shadow:
      inset 0 0 0 1px #ffffff14,
      0 3px 0 #00000040;
  }

  h2 {
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .price {
    font-size: 0.85rem;
    opacity: 0.85;
  }

  .preview {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    aspect-ratio: 1;
    padding: 6px;
    border-radius: 8px;
    background: var(--frame);
  }

  .preview span {
    background: var(--board-light);
  }

  .preview .dark {
    background: var(--board-dark);
  }

  .colours {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 10px 6px;
  }

  .colour {
    display: grid;
    justify-items: center;
    gap: 2px;
    text-align: center;
  }

  .colour .cap {
    width: 36px;
    height: 36px;
    filter: drop-shadow(0 2px 2px #00000066);
  }

  .colour .name {
    font-size: 0.85rem;
  }

  .colour .price {
    min-height: 1.3em;
    font-size: 0.75rem;
  }

  .colour button {
    width: 100%;
    min-height: 34px;
    padding: 4px 6px;
    font-size: 0.75rem;
    line-height: 1.2;
  }

  .sample {
    --s: 56px;
    position: relative;
    display: grid;
    place-items: center;
    height: 120px;
    border-radius: 8px;
    overflow: hidden;
    background: var(--board-light);
  }

  .cell {
    display: grid;
    width: var(--s);
    height: var(--s);
    padding: 6px;
    background: var(--board-dark);
  }

  .spray {
    position: absolute;
    left: calc(50% - 3.5 * var(--s));
    top: calc(50% - 3.5 * var(--s));
    width: calc(8 * var(--s));
    height: calc(8 * var(--s));
  }

  .ask {
    position: fixed;
    left: 50%;
    bottom: max(16px, env(safe-area-inset-bottom));
    z-index: 5;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    width: min(100% - 24px, 480px);
    padding: 14px;
    border-radius: 18px;
    background:
      var(--grain),
      linear-gradient(var(--page-from), var(--page-to));
    box-shadow:
      inset 0 0 0 4px var(--frame),
      0 12px 30px #0000008c;
    transform: translateX(-50%);
  }

  .ask span {
    flex: 1 1 100%;
    font-weight: 700;
  }
</style>
