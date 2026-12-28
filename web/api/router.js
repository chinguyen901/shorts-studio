// @ts-check
// The one Vercel Function: vercel.json rewrites /api/*, /files/* and /sfiles/* here (?__p=<original path>).
import { handle } from '../server/handle.js'
import { neonDb } from '../server/db.js'
import { neonStore } from '../server/store.js'

/** @type {import('../server/handle.js').Deps | null} */
let deps = null
function get() {
  if (deps) return deps
  const db = neonDb(process.env.DATABASE_URL || '')
  return (deps = { db, store: neonStore(db), env: process.env })
}

/** @param {Request} req */
export const GET = req => handle(req, get())
/** @param {Request} req */
export const POST = req => handle(req, get())
