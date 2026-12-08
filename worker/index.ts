import { AVATARS, type ApiError, CLOSE, isRoomId, type MeResponse, type Profile, type RegisterResponse } from '../shared/protocol'
import { bearer, hashToken, newToken } from './auth'
import { insertPlayer, loadByToken } from './db'
import { normalizeName } from './names'
import { refuse, Room } from './room'

export { Room }

const MAX_BODY = 65_536
const ROUTES: Record<string, string> = { '/api/players': 'POST', '/api/me': 'GET' }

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
