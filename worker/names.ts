import { NAME_MAX, textLength } from '../shared/protocol'

export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.trim().normalize('NFC')
  const length = textLength(name)
  if (length === 0 || length > NAME_MAX || /[\p{Cc}\p{Co}\p{Cs}ㅤᅟᅠﾠ⠀]|(?!‍)\p{Cf}|\p{M}{4,}/u.test(name)) return null
  if (!/[\p{L}\p{N}\p{S}]/u.test(name)) return null
  return name
}
