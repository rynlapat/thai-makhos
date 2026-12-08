import type { ClientMsg, ServerMsg } from '../../shared/protocol'

export type LinkStatus = 'connecting' | 'open' | 'retrying' | 'closed'
export interface Link { send(m: ClientMsg): void; close(): void }

const BACKOFF = [500, 1000, 2000, 3000]

export function openLink(opts: {
  url: string
  onMessage: (m: ServerMsg) => void
  onStatus: (s: LinkStatus, code: number | null) => void
  make?: (url: string) => WebSocket
  wait?: (ms: number) => Promise<void>
}): Link {
  const make = opts.make ?? ((u: string) => new WebSocket(u))
  const wait = opts.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  let ws: WebSocket | null = null
  let stopped = false
  let n = 0

  const connect = () => {
    opts.onStatus('connecting', null)
    const s = make(opts.url)
    ws = s
    s.onopen = () => {
      n = 0
      opts.onStatus('open', null)
    }
    s.onmessage = (e) => {
      try {
        opts.onMessage(JSON.parse(String(e.data)) as ServerMsg)
      } catch {
        return
      }
    }
    s.onclose = (e) => {
      if (stopped) return
      if (e.code >= 4000) {
        stopped = true
        opts.onStatus('closed', e.code)
        return
      }
      opts.onStatus('retrying', e.code)
      void wait(BACKOFF[Math.min(n++, 3)]).then(() => {
        if (!stopped) connect()
      })
    }
  }
  connect()

  return {
    send(m) {
      if (ws?.readyState === 1) ws.send(JSON.stringify(m))
    },
    close() {
      stopped = true
      ws?.close()
    },
  }
}
