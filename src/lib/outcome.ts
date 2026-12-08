import { type GameState, result } from '../../shared/rules'

export function outcomeReason(s: GameState, resigned: boolean): string | null {
  if (resigned) return 'ยอมแพ้'
  const r = result(s)
  if (r === null) return null
  if (r === 'draw') return 'เดินครบ 50 ตาโดยไม่มีการกินและไม่มีเบี้ยเดิน'
  const loser = r === 'south' ? 'north' : 'south'
  const wiped = !s.board.some(p => p?.side === loser)
  if (loser === 'south') return wiped ? 'หมากหมดกระดาน' : 'ไม่มีทางเดินแล้ว'
  return wiped ? 'กินหมากคอมหมดกระดาน' : 'คอมไม่มีทางเดินแล้ว'
}
