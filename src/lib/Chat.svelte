<script lang="ts">
  import { CHAT_MAX, QUICK_LINES, textLength } from '../../shared/protocol'
  import type { OnlineGame } from './online.svelte'

  let { game, myName, theirName }: { game: OnlineGame; myName: string; theirName: string } = $props()

  let open = $state(false)
  let text = $state('')
  let seen = $state(0)
  let pending = $state<{ text: string; after: number } | null>(null)
  let log = $state<HTMLElement>()

  const latest = $derived(game.view?.chat.at(-1)?.n ?? 0)
  const unread = $derived(game.chat.filter(l => l.side !== game.me && l.n > seen).length)
  const count = $derived(textLength(text.trim()))
  const tooLong = $derived(count > CHAT_MAX)
  const online = $derived(game.link === 'open')

  $effect(() => {
    if (open) seen = latest
  })

  $effect(() => {
    if (log && game.chat.at(-1)) log.scrollTop = log.scrollHeight
  })

  $effect(() => {
    const p = pending
    if (!p || !game.view?.chat.some(l => l.side === game.me && l.n > p.after && l.text === p.text)) return
    if (text.trim() === p.text) text = ''
    pending = null
  })

  function send(e: SubmitEvent): void {
    e.preventDefault()
    if (count === 0 || tooLong || !online) return
    pending = { text: text.trim(), after: latest }
    game.say(pending.text)
  }
</script>

<button
  class="toggle"
  aria-label={unread ? `แชท มีข้อความใหม่ ${unread}` : 'แชท'}
  aria-expanded={open}
  aria-controls="chat-panel"
  onclick={() => (open = !open)}
>
  💬
  {#if unread && !open}<span class="badge" aria-hidden="true">{unread}</span>{/if}
</button>

{#if open}
  <section class="panel" id="chat-panel" aria-label="แชท">
    <ol class="log" aria-live="polite" bind:this={log}>
      {#each game.chat as line (line.n)}
        <li class:mine={line.side === game.me}>{line.side === game.me ? myName : theirName}: {line.text}</li>
      {/each}
    </ol>
    <div class="quick" role="group" aria-label="ข้อความด่วน">
      {#each QUICK_LINES as line (line)}
        <button onclick={() => game.say(line)} disabled={!online}>{line}</button>
      {/each}
    </div>
    <form onsubmit={send}>
      <input bind:value={text} placeholder="พิมพ์ข้อความ…" aria-label="ข้อความ" aria-describedby="chat-count" />
      <span id="chat-count" class="count" class:over={tooLong}>{count}/{CHAT_MAX}</span>
      <button type="submit" disabled={count === 0 || tooLong || !online}>ส่ง</button>
    </form>
    <button class="mute" aria-pressed={game.muted} onclick={() => (game.muted = !game.muted)}>
      {game.muted ? 'เปิดแชทอีกฝ่าย' : 'ปิดแชทอีกฝ่าย'}
    </button>
  </section>
{/if}

<style>
  .toggle {
    position: relative;
    width: 52px;
    height: 44px;
    border: 0;
    border-radius: 12px;
    background: #ffffff1f;
    box-shadow:
      inset 0 1px 0 #ffffff1a,
      0 2px 0 #00000033;
    font-size: 22px;
    line-height: 1;
  }

  .toggle[aria-expanded='true'] {
    background: #ffffff38;
  }

  .badge {
    position: absolute;
    top: -6px;
    right: -6px;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--cap-north);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 20px;
  }

  .panel {
    grid-column: 1 / -1;
    display: grid;
    gap: 8px;
    padding: 10px;
    border-radius: 16px;
    background: #00000024;
    box-shadow: inset 0 0 0 1px #ffffff14;
  }

  .log {
    display: grid;
    align-content: start;
    gap: 4px;
    height: 120px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  .mine {
    opacity: 0.75;
  }

  .quick {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: thin;
    scrollbar-color: #ffffff40 transparent;
  }

  .quick button,
  .mute,
  form button {
    flex: none;
    min-height: 44px;
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: #ffffff1f;
    font-size: 0.85rem;
  }

  form {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 12px;
    background: var(--text);
    color: var(--ink);
    font: inherit;
    font-size: 1rem;
  }

  .count {
    font-size: 0.75rem;
    opacity: 0.7;
  }

  .count.over {
    color: #ff8a7a;
    opacity: 1;
    font-weight: 700;
  }

  form button {
    background: var(--text);
    color: var(--ink);
    font-weight: 700;
  }

  .quick button:disabled,
  form button:disabled {
    opacity: 0.4;
  }

  .mute {
    justify-self: start;
    background: #0000002e;
  }

  .mute[aria-pressed='true'] {
    background: var(--cap-north);
  }
</style>
