// Make the ADMIN_PASSWORD_HASH value for the web dashboard:   node scripts/hash-password.mjs
// It asks for the password (nothing is saved or sent anywhere) and prints the hash to paste into Vercel.
import { scryptSync, randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline'

const rl = createInterface({ input: process.stdin, output: process.stdout })
rl.question('Mật khẩu cho dashboard web (ít nhất 10 ký tự): ', pw => {
  rl.close()
  if (!pw || pw.length < 10) { console.error('Mật khẩu quá ngắn.'); process.exit(1) }
  const N = 16384, salt = randomBytes(16)
  const hash = scryptSync(pw, salt, 32, { N, maxmem: 64 * 1024 * 1024 })
  console.log(`\nADMIN_PASSWORD_HASH=scrypt$${N}$${salt.toString('base64')}$${hash.toString('base64')}`)
})
