import type { Profile } from '../shared/protocol'

export async function insertPlayer(
  db: D1Database,
  p: { name: string; avatar: string; tokenHash: string; now: number },
): Promise<Profile> {
  const r = await db
    .prepare('INSERT INTO players (token_hash, name, avatar, created_at) VALUES (?, ?, ?, ?)')
    .bind(p.tokenHash, p.name, p.avatar, p.now)
    .run()
  return { id: r.meta.last_row_id, name: p.name, avatar: p.avatar }
}

export function loadByToken(db: D1Database, hash: string): Promise<Profile | null> {
  return db.prepare('SELECT id, name, avatar FROM players WHERE token_hash = ?').bind(hash).first<Profile>()
}
