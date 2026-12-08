<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { CLOSE } from '../../shared/protocol'
  import Lobby from './Lobby.svelte'
  import { OnlineGame } from './online.svelte'
  import OnlineTable from './OnlineTable.svelte'
  import { createRoom, quickMatch, roomUrl } from './rooms'
  import type { Session } from './session.svelte'
  import { openLink } from './socket'
  import Waiting from './Waiting.svelte'

  let {
    session,
    invite,
    onexit,
    oncomputer,
    onexpired,
  }: {
    session: Session
    invite: { id: string; pin: string | null } | null
    onexit: () => void
    oncomputer: () => void
    onexpired: (text: string) => void
  } = $props()

  const EXPIRED = 'กุญแจเครื่องใช้ไม่ได้แล้ว ตั้งชื่อใหม่อีกครั้ง'
  const MESSAGES: Record<number, string> = {
    [CLOSE.wrongPin]: 'รหัสห้องไม่ถูกต้อง',
    [CLOSE.notFound]: 'ไม่พบห้องนี้ หรือห้องปิดไปแล้ว',
    [CLOSE.full]: 'ห้องนี้เต็มแล้ว',
    [CLOSE.replaced]: 'เปิดเกมนี้จากหน้าต่างอื่นแล้ว',
  }
  const OFFLINE = 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง'
  const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

  let game = $state<OnlineGame | null>(null)
  let quick = $state(false)
  let retried = false
  let attempt = 0
  let message = $state<string | null>(null)

  function join(id: string, pin: string | null, q: boolean): void {
    const token = session.token
    if (!token) return
    game?.leave()
    attempt++
    message = null
    quick = q
    game = new OnlineGame({
      connect: (onMessage, onStatus) => openLink({ url: roomUrl(location, id, token, pin), onMessage, onStatus }),
      wait,
      now: Date.now,
    })
  }

  async function rejoin(call: (token: string) => ReturnType<typeof quickMatch>, q: boolean): Promise<void> {
    const n = ++attempt
    const r = session.token ? await call(session.token) : null
    if (n !== attempt) return
    if (r?.ok) return join(r.data.id, null, q)
    game = null
    if (r?.status === 401) session.forget()
    else message = OFFLINE
  }

  function pick(id: string, pin: string | null, q: boolean): void {
    retried = false
    join(id, pin, q)
  }

  function leave(): void {
    attempt++
    game?.leave()
    game = null
  }

  function room(): void {
    game?.leave()
    void rejoin(t => createRoom(fetch, t, false), false)
  }

  function computer(): void {
    leave()
    oncomputer()
  }

  $effect(() => {
    if (game?.link !== 'closed') return
    const code = game.closeCode ?? 0
    if (code === CLOSE.full && quick && !retried) {
      retried = true
      void rejoin(t => quickMatch(fetch, t), true)
      return
    }
    game = null
    message = MESSAGES[code] ?? null
    if (code === CLOSE.unauthorized) {
      onexpired(EXPIRED)
      session.forget()
    }
  })

  onDestroy(leave)

  untrack(() => invite && join(invite.id, invite.pin, false))
</script>

{#if !game}
  <Lobby {session} {message} onjoin={pick} {onexit} />
{:else if !game.view || game.view.phase === 'waiting'}
  {#key game}
    <Waiting {game} {quick} onleave={leave} onroom={room} oncomputer={computer} />
  {/key}
{:else}
  <OnlineTable {game} {session} onleave={leave} />
{/if}
