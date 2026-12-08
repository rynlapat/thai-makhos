import { AVATARS, type ApiError, CLOSE, type CreateRoomResponse, type GrantResponse, isPin, isRoomId, type MeResponse, type Profile, type RegisterResponse, type RoomIdResponse, type RoomsResponse, type Wallet } from '../shared/protocol'
import { bearer, hashToken, newToken } from './auth'
import { insertPlayer, loadByToken } from './db'
import type { Equipped } from '../shared/catalog'
import { CPU_COINS, DAILY_BONUS, thaiDay } from '../shared/coins'
import { normalizeName } from './names'
import { Lobby, lobbyOf } from './lobby'
import { refuse, Room } from './room'
import { buy, equip, getWallet, grant } from './wallet'

export { Lobby, Room }

const MAX_BODY = 65_536
const ROUTES: Record<string, string> = { '/api/players': 'POST', '/api/me': 'GET', '/api/rooms': 'GET, POST', '/api/rooms/find': 'POST', '/api/match': 'POST', '/api/wallet': 'GET', '/api/daily': 'POST', '/api/coins/cpu': 'POST', '/api/shop/buy': 'POST', '/api/shop/equip': 'POST' }

class HttpError extends Error {
  constructor(readonly status: number, readonly code: ApiError['error']) {
    super(code)
  }
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } })

const invalid = () => new HttpError(400, 'invalid')

async function body(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'invalid')
  try {
    const data: unknown = JSON.parse(text)
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>
  } catch {}
  throw invalid()
}

async function authed(req: Request, env: Env): Promise<Profile> {
  const token = bearer(req)
  const profile = token ? await loadByToken(env.DB, await hashToken(token)) : null
  if (!profile) throw new HttpError(401, 'unauthorized')
  return profile
}

async function register(req: Request, env: Env): Promise<Response> {
  const b = await body(req)
  const name = normalizeName(b.name)
  const avatar = AVATARS.find((a) => a === b.avatar)
  if (!name || !avatar) throw invalid()
  const token = newToken()
  const profile = await insertPlayer(env.DB, { name, avatar, tokenHash: await hashToken(token), now: Date.now() })
  return json({ token, profile } satisfies RegisterResponse, 201)
}

async function joinRoom(req: Request, env: Env, id: string): Promise<Response> {
  if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'invalid' } satisfies ApiError, 426)
  if (!isRoomId(id)) return refuse(CLOSE.notFound)
  const token = new URL(req.url).searchParams.get('token')
  const profile = token ? await loadByToken(env.DB, await hashToken(token)) : null
  if (!profile) return refuse(CLOSE.unauthorized)
  const fwd = new Request(req)
  fwd.headers.set('x-profile', encodeURIComponent(JSON.stringify(profile)))
  return env.ROOM.get(env.ROOM.idFromName(id)).fetch(fwd)
}

async function route(req: Request, env: Env, path: string): Promise<Response> {
  const ws = /^\/api\/rooms\/([^/]+)\/ws$/.exec(path)
  if (req.method === 'GET' && ws) return joinRoom(req, env, ws[1])
  if (req.method === 'POST' && path === '/api/players') return register(req, env)
  if (req.method === 'GET' && path === '/api/me') return json({ profile: await authed(req, env) } satisfies MeResponse)
  if (req.method === 'GET' && path === '/api/rooms') return json({ rooms: await lobbyOf(env).list() } satisfies RoomsResponse)
  if (req.method === 'POST' && path === '/api/rooms') {
    const me = await authed(req, env)
    const b = await body(req)
    if (typeof b.locked !== 'boolean') throw invalid()
    return json(await lobbyOf(env).create(me, b.locked, false) satisfies CreateRoomResponse, 201)
  }
  if (req.method === 'POST' && path === '/api/rooms/find') {
    await authed(req, env)
    const { pin } = await body(req)
    if (!isPin(pin)) throw invalid()
    const id = await lobbyOf(env).find(pin)
    if (!id) throw new HttpError(404, 'not_found')
    return json({ id } satisfies RoomIdResponse)
  }
  if (req.method === 'POST' && path === '/api/match') {
    return json({ id: await lobbyOf(env).match(await authed(req, env)) } satisfies RoomIdResponse)
  }
  if (req.method === 'GET' && path === '/api/wallet') return json(await getWallet(env.DB, (await authed(req, env)).id) satisfies Wallet)
  if (req.method === 'POST' && path === '/api/daily') {
    const me = await authed(req, env)
    return json(await grant(env.DB, me.id, 'bonus', DAILY_BONUS, thaiDay(Date.now())) satisfies GrantResponse)
  }
  if (req.method === 'POST' && path === '/api/coins/cpu') {
    const me = await authed(req, env)
    const { level } = await body(req)
    if (typeof level !== 'string' || !Object.hasOwn(CPU_COINS, level)) throw invalid()
    return json(await grant(env.DB, me.id, 'cpu', CPU_COINS[level as keyof typeof CPU_COINS], thaiDay(Date.now())) satisfies GrantResponse)
  }
  if (req.method === 'POST' && path === '/api/shop/buy') {
    const me = await authed(req, env)
    const { item } = await body(req)
    if (typeof item !== 'string') throw invalid()
    const result = await buy(env.DB, me.id, item)
    if (result === 'poor') throw new HttpError(402, 'poor')
    if (result === 'owned') throw new HttpError(409, 'owned')
    if (result === 'unknown') throw invalid()
    return json(await getWallet(env.DB, me.id) satisfies Wallet)
  }
  if (req.method === 'POST' && path === '/api/shop/equip') {
    const me = await authed(req, env)
    const b = await body(req)
    const change: Partial<Equipped> = {}
    for (const key of ['board', 'piece', 'colour', 'effect'] as const) if (key in b) Object.assign(change, { [key]: b[key] })
    const result = await equip(env.DB, me.id, change)
    if (result === 'not_owned') throw new HttpError(403, 'not_owned')
    if (result === 'unknown') throw invalid()
    return json(await getWallet(env.DB, me.id) satisfies Wallet)
  }
  if (ROUTES[path]) return json({ error: 'invalid' } satisfies ApiError, 405, { allow: ROUTES[path] })
  return json({ error: 'invalid' } satisfies ApiError, 404)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req)
    try {
      return await route(req, env, path)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code } satisfies ApiError, e.status)
      throw e
    }
  },
} satisfies ExportedHandler<Env>
