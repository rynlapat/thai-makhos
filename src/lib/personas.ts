import type { Level } from '../../shared/ai'

export const PERSONAS: Record<Level, { name: string; avatar: string }> = {
  easy: { name: 'น้องเล็ก', avatar: '🧒' },
  medium: { name: 'พี่ต้น', avatar: '🧑' },
  hard: { name: 'ลุงหมาก', avatar: '🧔' },
}

export const PLAYER = { name: 'คุณ', avatar: '🙂' }
