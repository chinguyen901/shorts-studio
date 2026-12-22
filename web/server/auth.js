// @ts-check
// One user: a password checked against ADMIN_PASSWORD_HASH (scrypt, made by `node scripts/hash-password.mjs`),
// then a signed session cookie (HS256 JWT with SESSION_SECRET).
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'

export const COOKIE = 'ss_session'
const DAYS = 30

/** "scrypt$<N>$<salt b64>$<hash b64>" @param {string} password @param {string | undefined} stored */
export function checkPassword(password, stored) {
  const [alg, n, salt, hash] = (stored || '').split('$')
  if (alg !== 'scrypt' || !salt || !hash) return false
  const want = Buffer.from(hash, 'base64')
  const got = scryptSync(password, Buffer.from(salt, 'base64'), want.length, { N: Number(n) || 16384, maxmem: 64 * 1024 * 1024 })
  return got.length === want.length && timingSafeEqual(got, want)
}

/** @param {string | undefined} secret */
const key = secret => {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET chưa đặt hoặc ngắn hơn 32 ký tự')
  return new TextEncoder().encode(secret)
}

/** @param {string | undefined} secret */
export async function makeCookie(secret, secure = true) {
  const jwt = await new SignJWT({ sub: 'admin' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(`${DAYS}d`).sign(key(secret))
  return `${COOKIE}=${jwt}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${secure ? '; Secure' : ''}`
}
export const clearCookie = (secure = true) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`

/** @param {Request} req @param {string | undefined} secret */
export async function isAuthed(req, secret) {
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  if (!m) return false
  try { await jwtVerify(m[1], key(secret), { algorithms: ['HS256'] }); return true } catch { return false }
}
