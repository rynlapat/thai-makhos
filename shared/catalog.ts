export type ColourId = 'red' | 'green' | 'blue' | 'yellow' | 'purple' | 'pink' | 'orange' | 'black' | 'white'

export const COLOURS: Record<ColourId, { name: string; fill: string; rim: string }> = {
  red: { name: 'แดง', fill: '#d93636', rim: '#a01e1e' },
  green: { name: 'เขียว', fill: '#2e9e55', rim: '#1d6e3a' },
  blue: { name: 'น้ำเงิน', fill: '#2f6fd6', rim: '#1d4a99' },
  yellow: { name: 'เหลือง', fill: '#f2c230', rim: '#b8901a' },
  purple: { name: 'ม่วง', fill: '#8a4fc7', rim: '#5d3190' },
  pink: { name: 'ชมพู', fill: '#f07fb0', rim: '#c04f80' },
  orange: { name: 'ส้ม', fill: '#f08a24', rim: '#b8600f' },
  black: { name: 'ดำ', fill: '#2b2b30', rim: '#101014' },
  white: { name: 'ขาว', fill: '#f4f1ea', rim: '#b9b3a6' },
}

export interface BoardSkin { id: string; name: string; price: number; light: string; dark: string; frame: string }
export interface PieceSkin {
  id: string
  name: string
  shape: 'cap' | 'disc'
  face: string | null
  goldRim: boolean
  colours: ColourId[]
  free: ColourId[]
  price: number
  fallback: [ColourId, ColourId]
}
export interface Effect { id: string; name: string; price: number; particle: string }
export interface Look { piece: string; colour: ColourId; effect: string | null }
export interface Equipped extends Look { board: string }

export const BOARDS: readonly BoardSkin[] = [
  { id: 'wood', name: 'โต๊ะไม้', price: 0, light: '#f0d3a3', dark: '#9b6a3a', frame: '#4a2d17' },
  { id: 'pastel', name: 'การ์ตูนพาสเทล', price: 300, light: '#ffe4ef', dark: '#b9d8f5', frame: '#e79ac0' },
  { id: 'chalk', name: 'กระดานชอล์ก', price: 300, light: '#5a6b63', dark: '#2f3d36', frame: '#8a6a43' },
  { id: 'bamboo', name: 'ป่าไผ่', price: 400, light: '#e6efb8', dark: '#7fa14a', frame: '#4d6b2a' },
  { id: 'beach', name: 'ชายหาด', price: 400, light: '#fbeac0', dark: '#58b8d6', frame: '#c99a4e' },
  { id: 'marble', name: 'หินอ่อน', price: 500, light: 'linear-gradient(135deg, #f7f7f5, #dcdcd8)', dark: 'linear-gradient(135deg, #6f7378, #3f4348)', frame: '#2b2d30' },
  { id: 'neon', name: 'กลางคืนนีออน', price: 700, light: '#1b1f4a', dark: '#0a0c24', frame: '#00e5ff' },
  { id: 'sakura', name: 'ซากุระ', price: 700, light: '#fff0f4', dark: '#f4b6c8', frame: '#a85a72' },
  { id: 'thaigold', name: 'ไทยหรูแดงทอง', price: 1200, light: '#f3d27a', dark: '#8f1d1d', frame: '#c9961f' },
]

export const PIECES: readonly PieceSkin[] = [
  { id: 'bottlecap', name: 'ฝาขวด', shape: 'cap', face: null, goldRim: false, colours: ['red', 'green', 'blue', 'yellow', 'purple'], free: ['red', 'green'], price: 150, fallback: ['red', 'green'] },
  { id: 'flower', name: 'ดอกไม้', shape: 'disc', face: '🌼', goldRim: false, colours: ['pink', 'yellow', 'purple', 'white'], free: [], price: 250, fallback: ['white', 'purple'] },
  { id: 'star', name: 'ดาว', shape: 'disc', face: '⭐', goldRim: false, colours: ['blue', 'purple', 'black'], free: [], price: 250, fallback: ['black', 'purple'] },
  { id: 'cat', name: 'หน้าแมว', shape: 'disc', face: '🐱', goldRim: false, colours: ['orange', 'white', 'black', 'pink'], free: [], price: 300, fallback: ['white', 'black'] },
  { id: 'dog', name: 'หน้าหมา', shape: 'disc', face: '🐶', goldRim: false, colours: ['orange', 'white', 'black', 'blue'], free: [], price: 300, fallback: ['white', 'black'] },
  { id: 'frog', name: 'หน้ากบ', shape: 'disc', face: '🐸', goldRim: false, colours: ['green', 'yellow', 'blue'], free: [], price: 300, fallback: ['yellow', 'blue'] },
  { id: 'coin', name: 'เหรียญโบราณ', shape: 'disc', face: '฿', goldRim: true, colours: ['yellow', 'orange', 'white'], free: [], price: 500, fallback: ['white', 'orange'] },
  { id: 'lacquer', name: 'หมากรักขอบทอง', shape: 'disc', face: null, goldRim: true, colours: ['black', 'white', 'red'], free: [], price: 800, fallback: ['white', 'black'] },
]

export const EFFECTS: readonly Effect[] = [
  { id: 'sparkle', name: 'ประกายดาว', price: 250, particle: '✨' },
  { id: 'leaves', name: 'ใบไม้ร่วง', price: 250, particle: '🍂' },
  { id: 'bubbles', name: 'ฟองสบู่', price: 300, particle: '🫧' },
  { id: 'petals', name: 'กลีบดอกไม้', price: 400, particle: '🌸' },
  { id: 'fire', name: 'เปลวไฟ', price: 600, particle: '🔥' },
  { id: 'gold', name: 'ฝุ่นทอง', price: 1000, particle: 'gold dots' },
]

export const DEFAULT_EQUIPPED: Equipped = { board: 'wood', piece: 'bottlecap', colour: 'green', effect: null }
export const CPU_LOOK: Look = { piece: 'bottlecap', colour: 'red', effect: null }

export const boardItem = (id: string) => `board:${id}`
export const pieceItem = (skin: string, colour: ColourId) => `piece:${skin}:${colour}`
export const effectItem = (id: string) => `effect:${id}`

export function itemPrice(item: string): number | null {
  const [kind, id, colour] = item.split(':')
  if (kind === 'board' && item === boardItem(id)) return BOARDS.find((b) => b.id === id)?.price ?? null
  if (kind === 'effect' && item === effectItem(id)) return EFFECTS.find((e) => e.id === id)?.price ?? null
  if (kind === 'piece') {
    const p = PIECES.find((p) => p.id === id)
    if (!p || !p.colours.includes(colour as ColourId) || item !== pieceItem(id, colour as ColourId)) return null
    return p.free.includes(colour as ColourId) ? 0 : p.price
  }
  return null
}

export function owns(owned: readonly string[], item: string): boolean {
  return itemPrice(item) === 0 || owned.includes(item)
}

export function canEquip(owned: readonly string[], e: Equipped): boolean {
  const piece = PIECES.find((p) => p.id === e.piece)
  if (!piece || !piece.colours.includes(e.colour)) return false
  if (e.effect !== null && !EFFECTS.some((f) => f.id === e.effect)) return false
  return (
    BOARDS.some((b) => b.id === e.board) &&
    owns(owned, boardItem(e.board)) &&
    owns(owned, pieceItem(e.piece, e.colour)) &&
    (e.effect === null || owns(owned, effectItem(e.effect)))
  )
}

export function shownColour(theirs: Look, mine: Look): ColourId {
  if (theirs.colour !== mine.colour) return theirs.colour
  const fallback = PIECES.find((p) => p.id === theirs.piece)?.fallback ?? PIECES[0].fallback
  return fallback.find((c) => c !== mine.colour) ?? fallback[0]
}
