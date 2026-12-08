import { type Side, other } from '../../shared/board'
import type { GameResult } from '../../shared/protocol'
import { type GameState, result } from '../../shared/rules'

const QUIET_DRAW = 'เดินครบ 50 ตาโดยไม่มีการกินและไม่มีเบี้ยเดิน'

const wipedOut = (s: GameState, side: Side): boolean => !s.board.some(p => p?.side === side)

export function outcomeReason(s: GameState, resigned: boolean): string | null {
  if (resigned) return 'ยอมแพ้'
  const r = result(s)
  if (r === null) return null
  if (r === 'draw') return QUIET_DRAW
  const wiped = wipedOut(s, other(r))
  if (r === 'north') return wiped ? 'หมากหมดกระดาน' : 'ไม่มีทางเดินแล้ว'
  return wiped ? 'กินหมากคอมหมดกระดาน' : 'คอมไม่มีทางเดินแล้ว'
}

export function onlineReason(r: GameResult, me: Side, s: GameState): string {
  if (r.winner === 'draw') return r.reason === 'agreed' ? 'ตกลงเสมอกัน' : QUIET_DRAW
  const won = r.winner === me
  const who = won ? 'อีกฝ่าย' : 'คุณ'
  if (r.reason === 'resign') return `${who}ยอมแพ้`
  if (r.reason === 'left') return `${who}หลุดการเชื่อมต่อเกิน 60 วินาที`
  if (r.reason === 'claim') return `${who}ไม่เดินเกิน 3 นาที`
  const wiped = wipedOut(s, other(r.winner))
  if (won) return wiped ? 'กินหมากอีกฝ่ายหมดกระดาน' : 'อีกฝ่ายไม่มีทางเดินแล้ว'
  return wiped ? 'หมากหมดกระดาน' : 'ไม่มีทางเดินแล้ว'
}
