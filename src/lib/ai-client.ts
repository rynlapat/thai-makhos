import type { Level } from '../../shared/ai'
import type { GameState, Move } from '../../shared/rules'

export type Mover = (s: GameState, level: Level) => Promise<Move>

export function workerMover(): Mover {
  let waiting: { resolve: (m: Move) => void; reject: (e: unknown) => void }[] = []
  const spawn = (): Worker => {
    const w = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<Move>) => waiting.shift()?.resolve(e.data)
    const fail = (e: Event) => {
      const failed = waiting
      waiting = []
      w.terminate()
      worker = spawn()
      for (const p of failed) p.reject(e)
    }
    w.addEventListener('error', fail)
    w.addEventListener('messageerror', fail)
    return w
  }
  let worker = spawn()
  return (state, level) =>
    new Promise((resolve, reject) => {
      waiting.push({ resolve, reject })
      worker.postMessage({ state, level })
    })
}
