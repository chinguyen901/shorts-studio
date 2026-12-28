// @ts-check
// The web dashboard API. It answers with the same JSON as dashboard/server.py, read from the snapshots the worker on
// the PC writes to Neon; files are streamed from Neon. A POST never runs anything here: it is stored in `actions` and the
// worker replays it with server.apply_action().
import { randomBytes } from 'node:crypto'
import { checkPassword, makeCookie, clearCookie, isAuthed } from './auth.js'

/** @typedef {import('./db.js').Db} Db */
/** @typedef {import('./store.js').Store} Store */
/** @typedef {{ db: Db, store: Store, env: Record<string, string | undefined> }} Deps */
import { CHUNK } from './store.js'

const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/
const SAMPLE = /^[a-z0-9][a-z0-9_-]{0,60}$/
const JOBID = /^[a-f0-9]{8}$/
const UPLOAD_KEY = /^uploads\/[a-z0-9_-]+\/[A-Za-z0-9._-]+$/
const VIDEO_EXT = ['.mp4', '.mov', '.webm', '.mkv', '.m4v']
const ONLINE_S = 30
const UPLOAD_MAX = 150 * 1024 * 1024

// ---------------------------------------------------------------- helpers
/** @param {unknown} body @param {number} [status] @param {Record<string, string>} [headers] */
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } })
const err = (/** @type {string} */ msg, status = 400) => json({ error: msg }, status)

/** "YYYY-MM-DD HH:MM:SS" in the user's time zone, like server.py's now(). @param {string | Date | null | undefined} d @param {string} tz */
export function fmt(d, tz) {
  if (!d) return null
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(d)).map(x => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

/** Same rules as server.py slugify (without the folder check). @param {string} text */
export function slugify(text) {
  const s = text.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\x7f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '')
  return s || 'video'
}

const ACTIVE = { pitch: 'writing', create: 'writing', revise: 'writing', risk: 'checking' }
/** server.py project_status() for a project with a queued/running job. @param {string} kind */
const activeStatus = kind => /** @type {Record<string,string>} */ (ACTIVE)[kind] || 'rendering'

/** What a stored action will become on the PC: [job kind, slug] (null for instant actions such as ack). @param {string} path @param {any} body */
function actionJob(path, body) {
  const p = path.split('/')
  if (p[1] === 'projects' && p.length === 2) return [body.pitchFirst ? 'pitch' : 'create', body.slug]
  if (p[1] === 'projects' && p.length === 4) return /** @type {[string,string]|null} */ ({ render: ['render', p[2]], revise: ['revise', p[2]], riskcheck: ['risk', p[2]], retry: ['create', p[2]], pick: ['create', p[2]], repitch: ['pitch', p[2]] }[p[3]] || null)
  if (p[1] === 'ideas') return ['ideas', '_ideas']
  if (p[1] === 'samples' && p.length === 2) return ['sample', body.name]
  if (p[1] === 'samples' && p.length === 4) return p[3] === 'compare' ? ['compare', body.slug] : ['sample', p[2]]
  return null
}

/** Pending actions shown as queued jobs until the worker picks them up. @param {Db} db @param {string} tz */
async function pendingJobs(db, tz) {
  const rows = await db.query(`select id, path, body, created_at, taken_at from actions where done_at is null order by id desc limit 50`)
  return rows.flatMap(a => {
    const k = actionJob(a.path, a.body || {})
    if (!k) return []
    const id = a.path === 'api/ideas' && a.body?.id ? a.body.id : 'a' + a.id
    return [{ id, kind: k[0], slug: k[1] || '', status: 'queued', created: fmt(a.created_at, tz), started: null, ended: null,
      progress: null, eta: null, note: a.taken_at ? 'máy đang nhận việc' : 'chờ worker trên máy', opts: {}, pending: true }]
  })
}

/** Apply live queue state to a project summary, like server.py project_status(). */
function withStatus(/** @type {any} */ s, /** @type {any[]} */ open) {
  const j = open.find(x => x.slug === s.slug)
  return j ? { ...s, status: activeStatus(j.kind) } : s
}

/** @param {Db} db */
const openJobs = async db => (await db.query(`select data from jobs where status in ('queued','running') order by created_at`)).map(r => r.data)

/** @param {Db} db @param {string} path @param {unknown} body */
const enqueue = (db, path, body) => db.query(`insert into actions (path, body) values ($1, $2::jsonb) returning id`, [path, JSON.stringify(body ?? {})])

// ---------------------------------------------------------------- files
/** The bytes [start, end] of a stored file, one chunk at a time and only as fast as the browser reads. */
function fileStream(/** @type {Store} */ store, /** @type {string} */ key, /** @type {number} */ start, /** @type {number} */ end) {
  let pos = start
  return new ReadableStream({
    async pull(c) {
      const n = Math.floor(pos / CHUNK), base = n * CHUNK
      const data = await store.chunk(key, n)
      const part = data.subarray(pos - base, Math.min(data.length, end - base + 1))
      if (!part.length) return c.error(new Error('file changed while it was being read'))
      pos += part.length
      c.enqueue(new Uint8Array(part))
      if (pos > end) c.close()
    },
  }, { highWaterMark: 0 })
}

/** A stored file with Range (video seeking), ETag (no second download) and an optional download name. */
async function serveFile(/** @type {Request} */ req, /** @type {Store} */ store, /** @type {string} */ key, /** @type {string | null} */ saveAs) {
  const f = await store.info(key)
  if (!f) return err('not found', 404)
  /** @type {Record<string, string>} */
  const h = { 'content-type': f.type, 'accept-ranges': 'bytes', etag: f.etag, 'cache-control': `private, max-age=${key.includes('/versions/') ? 3600 : 60}` }
  if (saveAs) h['content-disposition'] = `attachment; filename="${saveAs.replace(/[^\w.-]+/g, '_')}"`
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '')
  let start = 0, end = f.size - 1, status = 200
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])) }
    else start = Math.max(0, f.size - Number(range[2]))
    if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${f.size}` } })
    status = 206
    h['content-range'] = `bytes ${start}-${end}/${f.size}`
  } else if (req.headers.get('if-none-match') === f.etag) return new Response(null, { status: 304, headers: h })
  h['content-length'] = String(end - start + 1)
  return new Response(fileStream(store, key, start, end), { status, headers: h })
}

// ---------------------------------------------------------------- GET
/** @param {string[]} parts @param {Deps} d @param {Request} req @param {URLSearchParams} query */
async function get(parts, { db, store, env }, req, query) {
  const tz = env.APP_TZ || 'Asia/Ho_Chi_Minh'
  const [a, b, c, e] = parts.slice(1)
  if (parts[0] === 'files' || parts[0] === 'sfiles') {
    const rest = parts.slice(2)
    if (!rest.length || rest.some(x => x === '..' || x === '.' || x.includes('\\'))) return err('not found', 404)
    if (parts[0] === 'files' ? !SLUG.test(parts[1] || '') : !SAMPLE.test(parts[1] || '') || !['sheet.jpg', 'profile.md', 'profile.json'].includes(rest.join('/'))) return err('not found', 404)
    const key = `${parts[0] === 'files' ? 'p' : 's'}/${parts[1]}/${rest.join('/')}`
    return serveFile(req, store, key, query.get('dl') ? `${parts[1]}-${rest[rest.length - 1]}` : null)
  }
  if (a === 'status' && !b) {
    const [w] = await db.query(`select id, tools, last_seen, extract(epoch from now() - last_seen) as age from workers order by last_seen desc limit 1`)
    const [p] = await db.query(`select count(*)::int as n from actions where done_at is null`)
    const base = { claude: false, ffmpeg: false, node: false, engine: false, pylibs: false, gitbash: false, windows: true, eleven: false, chatterbox: false, sketchfab: false, skill: '', home: '', models: 0, surfaces: 0 }
    return json({ ...base, ...(w?.tools || {}), mode: 'web', pending: p.n,
      worker: { online: !!w && Number(w.age) < ONLINE_S, last_seen: w ? fmt(w.last_seen, tz) : null, id: w?.id || null } })
  }
  if (a === 'projects' && !b) {
    const [rows, open, pend] = await Promise.all([db.query(`select summary from projects`), openJobs(db), pendingJobs(db, tz)])
    const live = [...open, ...pend]
    const list = rows.map(r => withStatus(r.summary, live))
    const have = new Set(list.map(s => s.slug))
    for (const a of await db.query(`select body, created_at from actions where path = 'api/projects' and done_at is null`)) {
      const s = a.body?.slug
      if (s && !have.has(s)) list.push({ slug: s, title: String(a.body.topic || s).split('\n')[0].slice(0, 90), status: 'writing', created: fmt(a.created_at, tz),
        updated: fmt(a.created_at, tz)?.slice(0, 16), thumb: null, versions: 0, engine: 'studio', retired: false, worlds: [], duration: null, story: null })
    }
    return json(list.sort((x, y) => String(y.updated).localeCompare(String(x.updated))))
  }
  if (a === 'projects' && b && !c) {
    if (!SLUG.test(b)) return err('bad project id')
    const [[row], jobs, pend, open] = await Promise.all([
      db.query(`select detail from projects where slug = $1`, [b]),
      db.query(`select data from jobs where slug = $1 order by created_at desc limit 12`, [b]), pendingJobs(db, tz), openJobs(db)])
    const mine = pend.filter(j => j.slug === b)
    let det = row?.detail
    if (!det) {
      const [a0] = await db.query(`select body, created_at from actions where path = 'api/projects' and body->>'slug' = $1 order by id desc limit 1`, [b])
      if (!a0) return err('no project', 404)
      const t = fmt(a0.created_at, tz)
      det = { slug: b, title: String(a0.body.topic || b).split('\n')[0].slice(0, 90), status: 'writing', created: t, updated: t?.slice(0, 16), thumb: null, engine: 'studio',
        retired: false, worlds: [], duration: null, story: null, brief: a0.body, versions: [], history: [{ t, action: 'Tạo dự án', note: String(a0.body.topic || '').slice(0, 200) }],
        script: '', shots: 0, voice: {}, music: null, publish: {}, sources: '', stills: [], approved_version: null, credits: '', sheet: null, checks: null, board: [], story_info: null, pitches: [], picked: null }
    }
    return json(withStatus({ ...det, jobs: [...jobs.map(r => r.data).reverse(), ...mine] }, [...open, ...mine]))
  }
  if (a === 'projects' && b && c === 'risk' && !e) {
    if (!SLUG.test(b)) return err('bad project id')
    const [row] = await db.query(`select risk from projects where slug = $1`, [b])
    return json(row?.risk || [])
  }
  if (a === 'ideas' && !b) {
    const [rows, open, pend] = await Promise.all([db.query(`select run from ideas_runs order by run->>'created' desc nulls last limit 30`), openJobs(db), pendingJobs(db, tz)])
    const st = Object.fromEntries(open.filter(j => j.kind === 'ideas').map(j => [j.id, j.status]))
    const runs = rows.map(r => ({ ...r.run, status: st[r.run.id] || r.run.status }))
    const have = new Set(runs.map(r => r.id))
    const extra = pend.filter(j => j.kind === 'ideas' && !have.has(j.id)).map(j => ({ id: j.id, created: j.created, opts: {}, note: '', status: 'queued', count: 0 }))
    return json([...extra, ...runs])
  }
  if (a === 'ideas' && b && !c) {
    if (!JOBID.test(b)) return err('bad id')
    const [row] = await db.query(`select ideas, trend_errors from ideas_runs where id = $1`, [b])
    return json({ ideas: row?.ideas || [], trend_errors: row?.trend_errors || [] })
  }
  if (a === 'samples' && !b) {
    const rows = await db.query(`select row from samples order by name`)
    return json({ root: 'thư mục samples trên máy chạy worker', samples: rows.map(r => r.row) })
  }
  if (a === 'samples' && b && !c) {
    if (!SAMPLE.test(b)) return err('tên video mẫu chỉ gồm a-z, 0-9, - và _')
    const [row] = await db.query(`select detail from samples where name = $1`, [b])
    return row?.detail ? json(row.detail) : err('chưa có hồ sơ video mẫu này')
  }
  if (a === 'jobs' && !b) {
    const [rows, pend] = await Promise.all([db.query(`select data from jobs order by created_at desc limit 60`), pendingJobs(db, tz)])
    return json([...pend, ...rows.map(r => r.data)])
  }
  if (a === 'jobs' && b && c === 'log' && !e) {
    if (/^a\d+$/.test(b) || (JOBID.test(b) && (await pendingJobs(db, tz)).some(j => j.id === b))) return json({ log: 'Đang chờ worker trên máy nhận việc…\n' })
    if (!JOBID.test(b)) return err('bad id')
    const [row] = await db.query(`select log from jobs where id = $1`, [b])
    return json({ log: row?.log || '' })
  }
  return err('not found', 404)
}

// ---------------------------------------------------------------- POST
/** @param {string[]} parts @param {any} body @param {Deps} d */
async function post(parts, body, { db, store }) {
  const path = parts.join('/')
  const [, a, b, c] = parts
  if (a === 'jobs' && b && c === 'cancel') {
    if (/^a\d+$/.test(b)) {
      const r = await db.query(`delete from actions where id = $1 and taken_at is null returning id`, [Number(b.slice(1))])
      return json({ ok: r.length > 0 })
    }
    if (!JOBID.test(b)) return err('bad id')
    const pend = await db.query(`delete from actions where path = 'api/ideas' and body->>'id' = $1 and taken_at is null returning id`, [b])
    if (pend.length) return json({ ok: true })
    const r = await db.query(`update jobs set cancel = true where id = $1 and status in ('queued','running') returning id`, [b])
    return json({ ok: r.length > 0 })
  }
  if (a === 'samples' && b === 'upload-url') {
    const name = String(body.name || ''), file = String(body.file || 'video.mp4').split(/[\\/]/).pop() || 'video.mp4'
    if (!SAMPLE.test(name)) return err('tên video mẫu chỉ gồm a-z, 0-9, - và _')
    const ext = (file.match(/\.[^.]+$/)?.[0] || '').toLowerCase()
    if (!VIDEO_EXT.includes(ext)) return err('chỉ nhận file video (mp4, mov, webm, mkv)')
    if (!(Number(body.size) > 0 && Number(body.size) <= UPLOAD_MAX)) return err('file trống hoặc lớn hơn 150 MB')
    const key = `uploads/${name}/${file.replace(/[^A-Za-z0-9._-]+/g, '-')}`
    await store.clearUploads()
    return json({ key, chunk: CHUNK })
  }
  if (a === 'samples' && b === 'chunk' && !c) {
    const n = Number(body.n), data = String(body.data || '')
    if (!UPLOAD_KEY.test(String(body.key || ''))) return err('thiếu file đã tải lên')
    if (!(Number.isInteger(n) && n >= 0 && n * CHUNK < UPLOAD_MAX) || !data || data.length > Math.ceil(CHUNK / 3) * 4) return err('mảnh file không hợp lệ')
    await store.putChunk(body.key, n, data)
    return json({ ok: true })
  }
  if (a === 'samples' && !b) {
    const name = String(body.name || '')
    if (!SAMPLE.test(name)) return err('tên video mẫu chỉ gồm a-z, 0-9, - và _')
    if (!UPLOAD_KEY.test(String(body.key || '')) || !(await store.uploadSize(body.key))) return err('thiếu file đã tải lên')
    await enqueue(db, path, { name, key: body.key, measure: !!body.measure })
    return json({ name, job: null })
  }
  if (a === 'samples' && b && c) {
    if (!SAMPLE.test(b) || !['reanalyze', 'seen', 'compare'].includes(c)) return err('not found', 404)
    const [row] = await db.query(`select 1 from samples where name = $1`, [b])
    if (!row) return err('chưa có hồ sơ video mẫu', 404)
    if (c === 'compare') {
      if (!SLUG.test(String(body.slug || ''))) return err('bad project id')
      const [p] = await db.query(`select (detail->'board') as board from projects where slug = $1`, [body.slug])
      if (!p?.board || !p.board.length) return err('dự án này chưa có board (chạy board hoặc render trước)')
      await enqueue(db, path, { slug: body.slug, lessons: !!body.lessons })
    } else await enqueue(db, path, {})
    return json({ ok: true })
  }
  if (a === 'ideas' && !b) {
    const id = randomBytes(4).toString('hex')
    await enqueue(db, path, { ...body, id })
    return json({ id })
  }
  if (a === 'projects' && !b) {
    delete body.samplePath   // a file path on the PC is only accepted from the dashboard running on that PC
    const topic = String(body.topic || '').trim() || (body.sample ? 'Làm lại từ video tham khảo' : '')
    if (topic.length < 5) return err('Hãy mô tả câu chuyện (ít nhất vài từ)')
    const base = slugify(String(body.name || topic.slice(0, 60)))
    const taken = new Set([...(await db.query(`select slug from projects`)).map(r => r.slug),
      ...(await db.query(`select body->>'slug' as slug from actions where path = 'api/projects'`)).map(r => r.slug)])
    let slug = base, k = 2
    while (taken.has(slug)) slug = `${base}-${k++}`
    await enqueue(db, path, { ...body, topic, slug })
    return json({ slug })
  }
  if (a === 'projects' && b && c) {
    if (!SLUG.test(b)) return err('bad project id')
    const [p] = await db.query(`select summary, detail, risk from projects where slug = $1`, [b])
    if (!p && c !== 'retry') return err('no project', 404)
    const det = p?.detail || {}
    if ((c === 'render' || c === 'revise') && det.retired) return err('Video này làm bằng engine đã gỡ: chỉ xem/tải được, không render hay sửa lại')
    if (c === 'render' && !det.script) return err('Chưa có spec.json')
    if (c === 'revise' && !String(body.note || '').trim()) return err('Hãy ghi góp ý')
    if (c === 'pick' || c === 'repitch') {
      if (det.script) return err("Video đã được dựng: dùng 'Yêu cầu sửa'")
      const [busy] = await db.query(`select 1 from actions where path in ($1, $2) and done_at is null limit 1`, [`api/projects/${b}/pick`, `api/projects/${b}/repitch`])
      if (busy || (await openJobs(db)).some((/** @type {any} */ j) => j.slug === b)) return err('Dự án đang có việc chạy, hãy đợi xong')
      if (c === 'pick' && !(det.pitches || [])[body.index]) return err('Không tìm thấy kịch bản này')
    }
    if (c === 'approve') {
      if (!(det.versions || []).length) return err('Chưa có video')
      const high = (p.risk || []).filter((/** @type {any} */ r) => r.level === 'high' && !r.ack).length
      if (high) return err(`Còn ${high} rủi ro cao chưa xử lý`)
      const v = det.versions[det.versions.length - 1].v
      await db.query(`update projects set summary = jsonb_set(summary, '{status}', '"approved"'), detail = detail || $2::jsonb where slug = $1`, [b, JSON.stringify({ status: 'approved', approved_version: v })])
    }
    if (c === 'ack') {   // show it at once; the worker writes review.json and re-syncs the real list
      const risk = (p.risk || []).map((/** @type {any} */ r) => r.id !== body.id ? r : { ...r, ack: body.undo ? null : { t: 'vừa xong', note: String(body.note || '').slice(0, 500) } })
      await db.query(`update projects set risk = $2::jsonb where slug = $1`, [b, JSON.stringify(risk)])
    }
    if (c === 'publish') {
      const pub = { title: body.title, description: body.description, hashtags: body.hashtags }
      await db.query(`update projects set detail = jsonb_set(detail, '{publish}', $2::jsonb) where slug = $1`, [b, JSON.stringify(pub)])
    }
    if (!['render', 'revise', 'approve', 'ack', 'retry', 'riskcheck', 'publish', 'pick', 'repitch', 'saveset'].includes(c)) return err('not found', 404)
    await enqueue(db, path, body)
    return json({ ok: true })
  }
  return err('not found', 404)
}

// ---------------------------------------------------------------- entry
/** @param {Request} req @param {Deps} deps */
export async function handle(req, deps) {
  const { db, env } = deps
  const url = new URL(req.url)
  const raw = url.searchParams.get('__p') ?? url.pathname.replace(/^\/+/, '')
  const parts = raw.split('/').filter(Boolean).map(decodeURIComponent)
  const secure = url.protocol === 'https:'
  try {
    if (req.method === 'POST') {
      // JSON only and same origin: a plain form on another site can neither be JSON nor pass the Origin check
      const origin = req.headers.get('origin')
      const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
      if (origin && host && new URL(origin).host !== host) return err('forbidden', 403)
      if (!(req.headers.get('content-type') || '').includes('application/json')) return err('cần JSON', 415)
    }
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : null
    if (parts.join('/') === 'api/auth/login' && req.method === 'POST') {
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local'
      const [n] = await db.query(`select count(*)::int as n from login_attempts where ip = $1 and at > now() - interval '15 minutes'`, [ip])
      if (n.n >= 8) return err('Sai quá nhiều lần, thử lại sau 15 phút', 429)
      if (!env.ADMIN_PASSWORD_HASH) return err('Chưa đặt ADMIN_PASSWORD_HASH trên Vercel', 500)
      if (!checkPassword(String(body?.password || ''), env.ADMIN_PASSWORD_HASH)) {
        await db.query(`insert into login_attempts (ip) values ($1)`, [ip])
        await db.query(`delete from login_attempts where at < now() - interval '1 day'`)
        return err('Sai mật khẩu', 401)
      }
      await db.query(`delete from login_attempts where ip = $1`, [ip])
      return json({ ok: true }, 200, { 'set-cookie': await makeCookie(env.SESSION_SECRET, secure) })
    }
    if (parts.join('/') === 'api/auth/logout') return json({ ok: true }, 200, { 'set-cookie': clearCookie(secure) })
    if (!(await isAuthed(req, env.SESSION_SECRET))) return err('Cần đăng nhập', 401)
    if (parts[0] === 'api' && req.method === 'POST') return await post(parts, body || {}, deps)
    if (req.method === 'GET' && (parts[0] === 'api' || parts[0] === 'files' || parts[0] === 'sfiles')) return await get(parts, deps, req, url.searchParams)
    return err('not found', 404)
  } catch (x) {
    console.error(x)
    return err('Lỗi máy chủ: ' + (/** @type {Error} */ (x).message || x), 500)
  }
}
