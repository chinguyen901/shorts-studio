// Create the tables on Neon (safe to run again):   DATABASE_URL=... node db/migrate.mjs
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) { console.error('Đặt biến DATABASE_URL (chuỗi kết nối Neon) trước.'); process.exit(1) }
const sql = neon(url)
const text = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
const stmts = text.split(/;\s*$/m).map(s => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean)
for (const s of stmts) await sql.query(s)
console.log(`Xong: ${stmts.length} câu lệnh (bảng projects, jobs, actions, ideas_runs, samples, workers, files, login_attempts).`)
