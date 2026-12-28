// @ts-check
// Files live in Neon, cut into chunks (web/db/schema.sql): the worker writes them, the functions stream them out.
// Data crosses the driver as base64, so bytea looks the same with every Postgres driver.

/** @typedef {import('./db.js').Db} Db */
/** @typedef {{ size: number, type: string, etag: string }} FileInfo */
/** @typedef {{
 *   info: (key: string) => Promise<FileInfo | null>,
 *   chunk: (key: string, n: number) => Promise<Buffer>,
 *   putChunk: (key: string, n: number, base64: string) => Promise<void>,
 *   uploadSize: (key: string) => Promise<number>,
 *   clearUploads: () => Promise<void>,
 * }} Store */

export const CHUNK = 2 * 1024 * 1024

/** @param {Db} db @returns {Store} */
export function neonStore(db) {
  return {
    async info(key) {
      const [f] = await db.query(`select size, type, mtime from files where key = $1`, [key])
      return f ? { size: Number(f.size), type: f.type, etag: `"${f.mtime}-${f.size}"` } : null
    },
    async chunk(key, n) {
      const [c] = await db.query(`select encode(data, 'base64') as b from file_chunks where key = $1 and n = $2`, [key, n])
      if (!c) throw new Error(`missing chunk ${n} of ${key}`)
      return Buffer.from(c.b, 'base64')
    },
    async putChunk(key, n, base64) {
      await db.query(`insert into file_chunks (key, n, data) values ($1, $2, decode($3, 'base64')) on conflict (key, n) do update set data = excluded.data`, [key, n, base64])
    },
    async uploadSize(key) {
      const [r] = await db.query(`select coalesce(sum(length(data)), 0) as n from file_chunks where key = $1`, [key])
      return Number(r.n)
    },
    // uploads that no pending action will read (abandoned halfway)
    async clearUploads() {
      await db.query(`delete from file_chunks where key like 'uploads/%' and key not in (select body->>'key' from actions where done_at is null and body->>'key' is not null)`)
    },
  }
}
