import { CLOSE, isPin, isRoomId, type CreateRoomResponse, type Phase, type RoomIdResponse, type RoomsResponse } from '../../shared/protocol'
import { api, type ApiResult } from './api'

const post = (body?: unknown): RequestInit => ({ method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const listRooms = (f: typeof fetch): Promise<ApiResult<RoomsResponse>> => api(f, '/api/rooms')

export const createRoom = (f: typeof fetch, token: string, locked: boolean): Promise<ApiResult<CreateRoomResponse>> =>
  api(f, '/api/rooms', post({ locked }), token)

export const findRoom = (f: typeof fetch, token: string, pin: string): Promise<ApiResult<RoomIdResponse>> =>
  api(f, '/api/rooms/find', post({ pin }), token)

export const quickMatch = (f: typeof fetch, token: string): Promise<ApiResult<RoomIdResponse>> => api(f, '/api/match', post(), token)

export const inviteLink = (origin: string, id: string, pin: string | null): string => `${origin}/#r=${id}${pin ? `&p=${pin}` : ''}`

export function parseInvite(hash: string): { id: string; pin: string | null } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''))
  const id = q.get('r')
  const pin = q.get('p')
  if (!isRoomId(id)) return null
  return { id, pin: isPin(pin) ? pin : null }
}

export const roomUrl = (loc: { protocol: string; host: string }, id: string, token: string, pin: string | null): string =>
  `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}/api/rooms/${id}/ws?token=${token}&pin=${pin ?? ''}`

const CLOSED: Record<number, string> = {
  [CLOSE.wrongPin]: 'รหัสห้องไม่ถูกต้อง',
  [CLOSE.notFound]: 'ไม่พบห้องนี้ หรือห้องปิดไปแล้ว',
  [CLOSE.full]: 'ห้องนี้เต็มแล้ว',
  [CLOSE.replaced]: 'เปิดเกมนี้จากหน้าต่างอื่นแล้ว',
}

export function afterClose(code: number, at: { quick: boolean; retried: boolean; phase: Phase | null }): { retry: boolean; message: string | null } {
  const lost = code === CLOSE.full || code === CLOSE.notFound
  if (lost && at.quick && !at.retried && at.phase === null) return { retry: true, message: null }
  if (lost && at.phase === 'playing') return { retry: false, message: 'หลุดการเชื่อมต่อนานเกิน 60 วินาที เกมนี้จบแล้ว' }
  return { retry: false, message: CLOSED[code] ?? null }
}
