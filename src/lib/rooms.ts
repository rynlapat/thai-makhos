import type { CreateRoomResponse, RoomIdResponse, RoomsResponse } from '../../shared/protocol'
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
  if (!id || !/^[a-z0-9]{8}$/.test(id)) return null
  return { id, pin: pin && /^\d{4}$/.test(pin) ? pin : null }
}

export const roomUrl = (loc: { protocol: string; host: string }, id: string, token: string, pin: string | null): string =>
  `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}/api/rooms/${id}/ws?token=${token}&pin=${pin ?? ''}`
