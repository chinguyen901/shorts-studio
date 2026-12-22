import * as React from 'react'
import { Clapperboard, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

/** Web mode only (Vercel): one password, checked against ADMIN_PASSWORD_HASH; the server sets a signed session cookie. */
export default function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = React.useState('')
  const [err, setErr] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api('auth/login', { password: pw }); onDone() } catch (x) { setErr((x as Error).message); setBusy(false) }
  }
  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 px-4">
      <form onSubmit={go} className="w-full max-w-sm rounded-xl border bg-card p-7 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Clapperboard className="size-4" /></div>
          <div><div className="font-semibold">Shorts Studio</div><div className="text-xs text-muted-foreground">Đăng nhập để tiếp tục</div></div>
        </div>
        <Input type="password" autoFocus placeholder="Mật khẩu" value={pw} onChange={e => setPw(e.target.value)} />
        {err && <p className="mt-2 text-[13px] text-danger">{err}</p>}
        <Button className="mt-4 w-full" disabled={busy || !pw}><LogIn />Đăng nhập</Button>
      </form>
    </div>
  )
}
