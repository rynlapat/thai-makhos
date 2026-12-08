import type { Level } from '../../shared/ai'
import type { GameState, Move } from '../../shared/rules'

export type Mover = (s: GameState, level: Level) => Promise<Move>

export function workerMover(): Mover {
  const worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' })
  const waiting: ((m: Move) => void)[] = []
  worker.onmessage = (e: MessageEvent<Move>) => waiting.shift()?.(e.data)
  return (state, level) =>
    new Promise(resolve => {
      waiting.push(resolve)
      worker.postMessage({ state, level })
    })
}
