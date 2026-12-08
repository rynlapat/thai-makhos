import type { Equipped } from '../shared/catalog'
import type { Profile } from '../shared/protocol'

interface Row { id: number; name: string; avatar: string; equipped: string }

function profile(r: Row): Profile {
  const { board, ...look } = JSON.parse(r.equipped) as Equipped
  return { id: r.id, name: r.name, avatar: r.avatar, look }
}

export async function insertPlayer(
  db: D1Database,
  p: { name: string; avatar: string; tokenHash: string; now: number },
): Promise<Profile> {
  const r = await db
    .prepare('INSERT INTO players (token_hash, name, avatar, created_at) VALUES (?, ?, ?, ?) RETURNING id, name, avatar, equipped')
    .bind(p.tokenHash, p.name, p.avatar, p.now)
    .first<Row>()
  return profile(r!)
}

export async function loadByToken(db: D1Database, hash: string): Promise<Profile | null> {
  const r = await db.prepare('SELECT id, name, avatar, equipped FROM players WHERE token_hash = ?').bind(hash).first<Row>()
  return r && profile(r)
}
