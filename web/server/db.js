// @ts-check
// Postgres access for the Vercel functions: Neon's HTTP driver (one round trip per query, no pool to manage).
import { neon } from '@neondatabase/serverless'

/** @typedef {{ query: (text: string, params?: unknown[]) => Promise<any[]> }} Db */

/** @param {string} url @returns {Db} */
export function neonDb(url) {
  const sql = neon(url)
  return { query: (text, params = []) => /** @type {Promise<any[]>} */ (sql.query(text, params)) }
}
