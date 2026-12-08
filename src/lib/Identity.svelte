<script lang="ts">
  import { untrack } from 'svelte'
  import { AVATARS } from '../../shared/protocol'
  import type { Session } from './session.svelte'

  let { session, notice = null, onback }: { session: Session; notice?: string | null; onback: () => void } = $props()

  const ERRORS = { invalid: 'ชื่อนี้ใช้ไม่ได้ ลองชื่ออื่นนะ', offline: 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง' }
  const first = untrack(() => session.needsName)

  let name = $state('')
  let avatar = $state<string>(AVATARS[0])
  let error = $state<string | null>(null)
  let busy = $state(false)

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    busy = true
    const r = await session.register(name.trim(), avatar)
    busy = false
    error = r === 'ok' ? null : ERRORS[r]
  }

  function later(): void {
    if (first) session.skip()
    onback()
  }
</script>

<main class="identity">
  <h1>ตั้งชื่อเล่น</h1>
  {#if notice}<p class="notice" role="alert">{notice}</p>{/if}
  <form onsubmit={submit}>
    <div class="field">
      <label for="name">ชื่อเล่น</label>
      <input id="name" bind:value={name} maxlength="64" autocomplete="nickname" aria-describedby="name-hint" required />
      <small id="name-hint">1–16 ตัวอักษร</small>
    </div>
    <fieldset>
      <legend>เลือกตัวการ์ตูน</legend>
      <div class="avatars">
        {#each AVATARS as a (a)}
          <label class="avatar">
            <input type="radio" name="avatar" value={a} bind:group={avatar} />
            <span>{a}</span>
          </label>
        {/each}
      </div>
    </fieldset>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="go" disabled={busy || !name.trim()}>เริ่มเล่น</button>
  </form>
  <button class="later" onclick={later}>{first ? 'ไว้ทีหลัง' : 'กลับเมนู'}</button>
</main>

<style>
  .identity {
    display: grid;
    align-content: center;
    gap: 20px;
    width: min(100% - 32px, 420px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 32px 0;
  }

  h1 {
    font-size: 2rem;
    font-weight: 800;
    text-align: center;
    text-shadow: 0 2px 0 var(--frame);
  }

  form {
    display: grid;
    gap: 18px;
  }

  .field {
    display: grid;
    gap: 6px;
    font-weight: 600;
  }

  input:not([type='radio']) {
    min-height: 48px;
    padding: 10px 14px;
    border: 0;
    border-radius: 14px;
    background: var(--text);
    color: var(--ink);
    font: inherit;
    font-size: 1.1rem;
  }

  small {
    font-weight: 400;
    font-size: 0.85rem;
    opacity: 0.75;
  }

  fieldset {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 8px;
    padding: 0;
    font-weight: 600;
  }

  .avatars {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }

  .avatar {
    position: relative;
    cursor: pointer;
  }

  .avatar input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .avatar span {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 18px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff14;
    font-size: 36px;
    line-height: 1;
  }

  .avatar input:checked + span {
    background: var(--text);
    box-shadow: inset 0 0 0 3px var(--glow);
  }

  .avatar input:focus-visible + span {
    outline: 3px solid var(--glow);
    outline-offset: 2px;
  }

  .notice {
    padding: 10px 14px;
    border-radius: 14px;
    background: #d936363d;
    box-shadow: inset 0 0 0 1px #ff9b9b40;
    font-weight: 600;
  }

  .error {
    color: #ffc2b0;
    font-weight: 600;
  }

  .go {
    min-height: 52px;
    border: 0;
    border-radius: 16px;
    background: var(--text);
    box-shadow: 0 3px 0 #00000040;
    color: var(--ink);
    font-size: 1.15rem;
    font-weight: 700;
  }

  .go:disabled {
    opacity: 0.5;
  }

  .later {
    justify-self: center;
    min-height: 44px;
    padding: 8px 16px;
    border: 0;
    background: none;
    text-decoration: underline;
    opacity: 0.85;
  }
</style>
