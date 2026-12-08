import { expect, test } from 'vitest'
import { openLink, type LinkStatus } from './socket'

class FakeSocket {
  readyState = 0
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  constructor(readonly url: string) {}
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  message(data: string) {
    this.onmessage?.({ data })
  }
  closeWith(code: number) {
    this.readyState = 3
    this.onclose?.({ code })
  }
  send(d: string) {
    this.sent.push(d)
  }
  close() {
    this.closeWith(1000)
  }
}

const setup = () => {
  const sockets: FakeSocket[] = []
  const status: [LinkStatus, number | null][] = []
  const waits: number[] = []
  const msgs: unknown[] = []
  const link = openLink({
    url: 'ws://x',
    onMessage: (m) => msgs.push(m),
    onStatus: (s, c) => status.push([s, c]),
    make: (u) => {
      const s = new FakeSocket(u)
      sockets.push(s)
      return s as unknown as WebSocket
    },
    wait: async (ms) => void waits.push(ms),
  })
  return { link, sockets, status, waits, msgs }
}
const tick = () => new Promise((r) => setTimeout(r, 0))

test('messages are parsed and passed on', () => {
  const { sockets, msgs } = setup()
  sockets[0].open()
  sockets[0].message('{"t":"lift","sq":3}')
  sockets[0].message('nope')
  expect(msgs).toEqual([{ t: 'lift', sq: 3 }])
})

test('drops below 4000 reconnect with backoff, 4xxx stops', async () => {
  const { sockets, status, waits } = setup()
  sockets[0].closeWith(1006)
  expect(status.at(-1)).toEqual(['retrying', 1006])
  await tick()
  expect(sockets).toHaveLength(2)
  expect(sockets[1].url).toBe('ws://x')
  expect(waits).toEqual([500])
  sockets[1].closeWith(4003)
  await tick()
  expect(status.at(-1)).toEqual(['closed', 4003])
  expect(sockets).toHaveLength(2)
})

test('close() stops reconnecting', async () => {
  const { link, sockets } = setup()
  sockets[0].open()
  link.close()
  await tick()
  expect(sockets).toHaveLength(1)
})

test('send while not open is dropped', () => {
  const { link, sockets } = setup()
  link.send({ t: 'resign' })
  expect(sockets[0].sent).toEqual([])
  sockets[0].open()
  link.send({ t: 'resign' })
  expect(sockets[0].sent).toEqual(['{"t":"resign"}'])
})

test('backoff grows and caps, and resets after an open', async () => {
  const { sockets, waits } = setup()
  for (let i = 0; i < 5; i++) {
    sockets.at(-1)!.closeWith(1006)
    await tick()
  }
  expect(waits).toEqual([500, 1000, 2000, 3000, 3000])
  sockets.at(-1)!.open()
  sockets.at(-1)!.closeWith(1006)
  await tick()
  expect(waits.at(-1)).toBe(500)
})

test('close() during the wait opens no new socket', async () => {
  const sockets: FakeSocket[] = []
  let release = () => {}
  const link = openLink({
    url: 'ws://x',
    onMessage: () => {},
    onStatus: () => {},
    make: (u) => (sockets.push(new FakeSocket(u)), sockets.at(-1) as unknown as WebSocket),
    wait: () => new Promise<void>((r) => (release = r)),
  })
  sockets[0].closeWith(1006)
  link.close()
  release()
  await tick()
  expect(sockets).toHaveLength(1)
})
