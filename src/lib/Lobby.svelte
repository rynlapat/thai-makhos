<script lang="ts">
  import type { RoomSummary } from '../../shared/protocol'
  import type { ApiResult } from './api'
  import { createRoom, findRoom, listRooms, quickMatch } from './rooms'
  import type { Session } from './session.svelte'

  let {
    session,
    message,
    onjoin,
    onexit,
  }: { session: Session; message: string | null; onjoin: (id: string, pin: string | null, quick: boolean) => void; onexit: () => void } =
    $props()

  const OFFLINE = 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง'

  let rooms = $state.raw<RoomSummary[] | null>(null)
  let creating = $state(false)
  let pin = $state('')
  let asking = $state<string | null>(null)
  let roomPin = $state('')
  let error = $state<string | null>(null)
  let busy = $state(false)

  const shown = $derived(error ?? message)
  const focus = (el: HTMLElement) => el.focus()

  async function load(): Promise<void> {
    const r = await listRooms(fetch)
    if (r.ok) rooms = r.data.rooms
  }

  $effect(() => {
    void load()
    const t = setInterval(() => {
      if (!document.hidden) void load()
    }, 3000)
    return () => clearInterval(t)
  })

  async function run<T>(call: (token: string) => Promise<ApiResult<T>>, ok: (data: T) => void, notFound = OFFLINE): Promise<void> {
    if (busy || !session.token) return
    busy = true
    error = null
    const r = await call(session.token)
    busy = false
    if (r.ok) ok(r.data)
    else if (r.status === 401) session.forget()
    else error = r.status === 404 ? notFound : OFFLINE
  }

  const quick = () => run(t => quickMatch(fetch, t), d => onjoin(d.id, null, true))

  const create = (locked: boolean) => run(t => createRoom(fetch, t, locked), d => onjoin(d.id, d.pin, false))

  function enter(e: SubmitEvent): void {
    e.preventDefault()
    const p = pin
    void run(t => findRoom(fetch, t, p), d => onjoin(d.id, p, false), 'ไม่พบห้องที่ใช้รหัสนี้')
  }

  function join(r: RoomSummary): void {
    if (!r.locked) return onjoin(r.id, null, false)
    asking = r.id
    roomPin = ''
  }

  function enterRoom(e: SubmitEvent, id: string): void {
    e.preventDefault()
    onjoin(id, roomPin, false)
  }
</script>

<main class="lobby">
  <header>
    <h1>เล่นออนไลน์</h1>
    <button class="back" onclick={onexit}>กลับเมนู</button>
  </header>

  {#if shown}<p class="message" role="alert">{shown}</p>{/if}

  <div class="start">
    <button class="big" onclick={quick} disabled={busy}>⚡ จับคู่ด่วน</button>
    <button class="big" onclick={() => (creating = !creating)} aria-expanded={creating} disabled={busy}>+ สร้างห้อง</button>
  </div>

  {#if creating}
    <div class="kinds" role="group" aria-label="เลือกแบบห้อง">
      <button onclick={() => create(false)} disabled={busy}>
        <b>🔓 ห้องเปิด</b>
        <span>ใครก็เข้าได้</span>
      </button>
      <button onclick={() => create(true)} disabled={busy}>
        <b>🔒 ห้องล็อก</b>
        <span>ต้องใส่รหัส 4 หลัก</span>
      </button>
    </div>
  {/if}

  <form class="pin" onsubmit={enter}>
    <label for="pin">กรอกรหัสห้อง</label>
    <div class="row">
      <input id="pin" bind:value={pin} inputmode="numeric" maxlength="4" autocomplete="off" />
      <button disabled={busy || !/^\d{4}$/.test(pin)}>เข้าห้อง</button>
    </div>
  </form>

  <section aria-labelledby="rooms-title">
    <h2 id="rooms-title">ห้องที่รอคนเล่น</h2>
    {#if rooms && rooms.length === 0}
      <p class="empty">ยังไม่มีห้องที่รออยู่ ลองสร้างห้องเองสิ</p>
    {:else if rooms}
      <ul>
        {#each rooms as r (r.id)}
          <li>
            <span class="avatar" aria-hidden="true">{r.avatar}</span>
            <span class="host">ห้องของ {r.host}</span>
            <span role="img" aria-label={r.locked ? 'ห้องล็อก' : 'ห้องเปิด'}>{r.locked ? '🔒' : '🔓'}</span>
            <button onclick={() => join(r)}>เข้าเล่น</button>
            {#if asking === r.id}
              <form class="ask" onsubmit={e => enterRoom(e, r.id)}>
                <input
                  bind:value={roomPin}
                  inputmode="numeric"
                  maxlength="4"
                  autocomplete="off"
                  aria-label="รหัสห้องของ {r.host}"
                  placeholder="รหัส 4 หลัก"
                  {@attach focus}
                />
                <button disabled={!/^\d{4}$/.test(roomPin)}>เข้าห้อง</button>
              </form>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<style>
  .lobby {
    display: grid;
    align-content: start;
    gap: 18px;
    width: min(100% - 32px, 480px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: max(24px, env(safe-area-inset-top)) 0 max(24px, env(safe-area-inset-bottom));
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  h1 {
    font-size: 1.8rem;
    font-weight: 800;
    text-shadow: 0 2px 0 var(--frame);
  }

  h2 {
    margin-bottom: 8px;
    font-size: 1rem;
    font-weight: 600;
    opacity: 0.8;
  }

  button {
    min-height: 44px;
    padding: 8px 16px;
    border: 0;
    border-radius: 14px;
    background: #0000002e;
    box-shadow: inset 0 0 0 1px #ffffff1f;
  }

  button:disabled {
    opacity: 0.5;
  }

  .back {
    border-radius: 999px;
    font-size: 0.92rem;
  }

  .message {
    padding: 10px 14px;
    border-radius: 14px;
    background: #d936363d;
    box-shadow: inset 0 0 0 1px #ff9b9b40;
    font-weight: 600;
  }

  .start {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .big {
    min-height: 64px;
    border-radius: 18px;
    background: var(--text);
    box-shadow: 0 3px 0 #00000040;
    color: var(--ink);
    font-size: 1.1rem;
    font-weight: 700;
  }

  .kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .kinds button {
    display: grid;
    gap: 2px;
    padding: 12px;
    border-radius: 16px;
  }

  .kinds span {
    font-size: 0.85rem;
    opacity: 0.8;
  }

  .pin {
    display: grid;
    gap: 6px;
  }

  label {
    font-weight: 600;
  }

  .row,
  .ask {
    display: flex;
    gap: 8px;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 8px 14px;
    border: 0;
    border-radius: 14px;
    background: var(--text);
    color: var(--ink);
    font: inherit;
    font-size: 1.2rem;
    letter-spacing: 0.3em;
  }

  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 8px 8px 8px 10px;
    border-radius: 16px;
    background: #00000024;
    box-shadow: inset 0 0 0 1px #ffffff0f;
  }

  .avatar {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 40%, #fff3df33, #fff3df12);
    font-size: 24px;
    line-height: 1;
  }

  .host {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-weight: 600;
  }

  .ask {
    flex-basis: 100%;
  }

  .empty {
    opacity: 0.75;
  }
</style>
