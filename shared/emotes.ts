export type Emote = 'laugh' | 'shock' | 'thumbs' | 'think' | 'wai' | 'slam'

export const EMOTES: readonly { id: Emote; emoji: string; label: string }[] = [
  { id: 'laugh', emoji: '😆', label: 'หัวเราะ' },
  { id: 'shock', emoji: '😱', label: 'ตกใจ' },
  { id: 'thumbs', emoji: '👍', label: 'ยกนิ้ว' },
  { id: 'think', emoji: '🤔', label: 'คิดหนัก' },
  { id: 'wai', emoji: '🙏', label: 'ไหว้' },
  { id: 'slam', emoji: '😤', label: 'ทุบโต๊ะ' },
]
