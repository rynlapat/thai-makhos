import { type Level, chooseMove } from '../../shared/ai'
import type { GameState } from '../../shared/rules'

self.onmessage = (e: MessageEvent<{ state: GameState; level: Level }>) => {
  self.postMessage(chooseMove(e.data.state, e.data.level, Math.random))
}
