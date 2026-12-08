import { afterEach, expect, test, vi } from 'vitest'
import { newGame } from '../../shared/rules'
import { workerMover } from './ai-client'

class FakeWorker extends EventTarget {
  static made: FakeWorker[] = []
  onmessage: ((e: MessageEvent) => void) | null = null
  constructor() {
    super()
    FakeWorker.made.push(this)
  }
  postMessage() {}
  terminate() {}
}

afterEach(() => {
  vi.unstubAllGlobals()
  FakeWorker.made = []
})

test('a failing worker is restarted only when the next request needs it', async () => {
  vi.stubGlobal('Worker', FakeWorker)
  const move = workerMover()
  const reply = { from: 1, path: [10], captured: [] }
  const first = move(newGame('north'), 'easy')
  FakeWorker.made[0].onmessage!(new MessageEvent('message', { data: reply }))
  await expect(first).resolves.toEqual(reply)
  FakeWorker.made[0].dispatchEvent(new Event('error'))
  expect(FakeWorker.made).toHaveLength(1)
  const second = move(newGame('north'), 'easy')
  expect(FakeWorker.made).toHaveLength(2)
  FakeWorker.made[1].dispatchEvent(new Event('error'))
  await expect(second).rejects.toBeInstanceOf(Error)
  expect(FakeWorker.made).toHaveLength(2)
  void move(newGame('north'), 'easy')
  expect(FakeWorker.made).toHaveLength(3)
})
