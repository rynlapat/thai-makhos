import type { Level } from '../../shared/ai'
import { CPU_COINS } from '../../shared/coins'
import type { Award } from '../../shared/protocol'

const CAPPED = 'ครบเพดานวันนี้แล้ว'

export function onlinePrize(a: Award | null): string | null {
  if (!a || a.why === 'none') return null
  if (a.why === 'short') return 'เกมสั้นกว่า 10 ตา ไม่ได้เหรียญ'
  if (a.why === 'ok') return `+${a.coins} เหรียญ`
  return a.coins > 0 ? `+${a.coins} เหรียญ (${CAPPED})` : 'วันนี้ได้เหรียญจากออนไลน์ครบ 300 แล้ว'
}

export function cpuPrize(granted: number | null, level: Level, named = true): string | null {
  if (!named) return 'ตั้งชื่อก่อนถึงจะได้เหรียญ'
  if (granted === null) return 'ออฟไลน์อยู่ เลยไม่ได้เหรียญ'
  if (granted === 0) return 'วันนี้ได้เหรียญจากเล่นกับคอมครบ 100 แล้ว'
  return granted < CPU_COINS[level] ? `+${granted} เหรียญ (${CAPPED})` : `+${granted} เหรียญ`
}
