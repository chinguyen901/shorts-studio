import * as React from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate, Link } from 'react-router-dom'
import { Clapperboard, Lightbulb, Target, ListTodo, Plus, Moon, Sun, Menu, LogOut, ChevronRight, PowerOff } from 'lucide-react'
import { Button } from './components/ui/button'
import { Tip } from './components/ui/misc'
import { UIContext, type CreatePreset } from './components/ui-context'
import { LogSheet, isOpen } from './components/shared'
import { CreateDialog } from './components/CreateDialog'
import { SetupDialog } from './components/SetupDialog'
import { useJobs, useStatus, useProject, api, type Status } from './lib/api'
import { cn } from './lib/utils'
import Projects from './pages/Projects'
import Project from './pages/Project'
import Ideas from './pages/Ideas'
import Samples from './pages/Samples'
const Sample = React.lazy(() => import('./pages/Sample'))
import Queue from './pages/Queue'
import Login from './pages/Login'
import Landing from './pages/Landing'

function useTheme() {
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'))
  React.useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  return [dark, setDark] as const
}

/** One line about whether work can run; the technical list opens in the setup dialog. */
function Health({ s, onSetup }: { s?: Status; onSetup: () => void }) {
  if (!s) return <div className="px-5 text-xs text-muted-foreground">Đang kết nối…</div>
  const web = s.mode === 'web'
  const missing = [s.claude, s.ffmpeg, s.node && s.engine, s.surfaces > 0, s.pylibs, !s.windows || s.gitbash, s.chatterbox].filter(x => !x).length
  const off = web && !s.worker?.online
  return (
    <button type="button" onClick={onSetup} className="surface mx-3 flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 text-left text-xs transition-colors hover:border-primary/60 cursor-pointer">
      <span className={cn('size-2 shrink-0 rounded-full', off ? 'bg-danger' : missing ? 'bg-warning' : 'bg-success')} />
      <span className="min-w-0 flex-1"><span className="block font-medium">{off ? 'Máy dựng video đang tắt' : missing ? `Cần cài thêm ${missing} mục` : 'Sẵn sàng làm video'}</span>
        <span className="block text-muted-foreground">Xem chi tiết</span></span>
    </button>
  )
}

/** Web only: nothing runs while the PC is off, so say it on every page (and on phones). */
function OfflineBanner({ s }: { s?: Status }) {
  if (s?.mode !== 'web' || s.worker?.online) return null
  return (
    <div role="status" className="rise mb-5 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-[13.5px]">
      <PowerOff className="mt-0.5 size-4 shrink-0 text-warning" />
      <div><b>Máy dựng video đang tắt.</b> Việc bạn giao sẽ chờ trong hàng đợi. Mở <code>start-worker</code> trên máy tính để chạy.
        {s.worker?.last_seen && <span className="text-muted-foreground"> Hoạt động lần cuối: {s.worker.last_seen}.</span>}</div>
    </div>
  )
}

function Crumbs() {
  const parts = useLocation().pathname.split('/').filter(Boolean)
  const { data: p } = useProject(parts[0] === 'p' ? parts[1] : undefined)
  const root: Record<string, [string, string]> = { p: ['Dự án', '/'], ideas: ['Tìm ý tưởng', '/ideas'], samples: ['Video mẫu', '/samples'], queue: ['Hàng đợi', '/queue'] }
  const [label, href] = root[parts[0]] ?? ['Dự án', '/']
  const leaf = parts[0] === 'p' ? (p?.title ?? parts[1]) : parts[0] === 'samples' || parts[0] === 'ideas' ? parts[1] : undefined
  return (
    <nav className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
      <Link to={href} className="whitespace-nowrap hover:text-foreground">{label}</Link>
      {leaf && <><ChevronRight className="size-3.5 shrink-0" /><span className="truncate text-foreground font-medium">{leaf}</span></>}
    </nav>
  )
}

/** Phones and tablets: the four pages under the thumb, "new video" in the middle. */
function BottomNav({ links, onCreate }: { links: [string, string, React.ElementType, number?][]; onCreate: () => void }) {
  const { pathname } = useLocation()
  const item = ([to, label, I, n]: [string, string, React.ElementType, number?]) => (
    <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px]',
      isActive || (to === '/' && pathname.startsWith('/p/')) ? 'font-medium text-primary' : 'text-muted-foreground')}>
      <span className="relative"><I className="size-5" />{n ? <span className="absolute -right-2.5 -top-1.5 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums">{n}</span> : null}</span>
      <span className="truncate">{label}</span>
    </NavLink>)
  return (
    <nav aria-label="Điều hướng" className="fixed inset-x-0 bottom-0 z-30 border-t bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <div className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {links.slice(0, 2).map(item)}
        <button type="button" onClick={onCreate} aria-label="Tạo video mới" className="grid place-items-center cursor-pointer">
          <span className="glow grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="size-6" /></span>
        </button>
        {links.slice(2).map(item)}
      </div>
    </nav>
  )
}

export default function App() {
  const [dark, setDark] = useTheme()
  const [log, setLog] = React.useState<string | null>(null)
  const [create, setCreate] = React.useState<{ open: boolean; pre?: CreatePreset }>({ open: false })
  const [setup, setSetup] = React.useState(false)
  const [nav, setNav] = React.useState(false)
  const [auth, setAuth] = React.useState(false)
  const status = useStatus()
  const jobs = useJobs()
  const loc = useLocation()
  const go = useNavigate()
  const [login, setLogin] = React.useState(false)
  React.useEffect(() => setNav(false), [loc.pathname])
  React.useEffect(() => { const f = () => setAuth(true); window.addEventListener('auth-required', f); return () => window.removeEventListener('auth-required', f) }, [])

  const open = (jobs.data ?? []).filter(isOpen).length
  const ui = React.useMemo(() => ({ openLog: setLog, openCreate: (pre?: CreatePreset) => setCreate({ open: true, pre }), openSetup: () => setSetup(true) }), [])
  // the public page: for anybody not signed in (web), and at #/gioi-thieu any time
  const intro = loc.pathname === '/gioi-thieu'
  if (auth) return login ? <Login onBack={() => setLogin(false)} onDone={() => { setAuth(false); location.reload() }} /> : <Landing onLogin={() => setLogin(true)} />
  if (intro) return <Landing onLogin={() => go('/')} loginLabel="Vào ứng dụng" />
  if (status.isLoading) return <div className="grid min-h-dvh place-items-center" role="status" aria-label="Đang tải"><div className="glow grid size-14 animate-pulse place-items-center rounded-2xl bg-primary text-primary-foreground"><Clapperboard className="size-6" /></div></div>

  const links: [string, string, React.ElementType, number?][] = [['/', 'Dự án', Clapperboard], ['/ideas', 'Tìm ý tưởng', Lightbulb], ['/samples', 'Video mẫu', Target], ['/queue', 'Hàng đợi', ListTodo, open]]
  const sidebar = (
    <aside className="flex h-full w-60 flex-col gap-1 overflow-y-auto scrollbar-thin border-r bg-sidebar/85 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur max-lg:bg-sidebar">
      <Link to="/" className="mb-5 flex items-center gap-2.5 px-5">
        <div className="glow grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Clapperboard className="size-4" /></div>
        <div className="leading-tight"><div className="font-semibold tracking-tight">Shorts Studio</div><div className="text-[11px] text-muted-foreground">Xưởng video ngắn</div></div>
      </Link>
      <div className="px-3 pb-3"><Button className="w-full" onClick={() => { setNav(false); ui.openCreate() }}><Plus />Tạo video mới</Button></div>
      <div className="px-5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">Studio</div>
      <nav className="grid gap-0.5 px-3">
        {links.map(([to, l, I, n]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-full px-3.5 py-2 pointer-coarse:py-2.5 text-[13.5px] transition-colors',
            isActive || (to === '/' && loc.pathname.startsWith('/p/')) ? 'glow bg-primary font-medium text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
            <I className="size-4" />{l}{n ? <span className="ml-auto rounded-full bg-background/80 px-1.5 text-[11px] font-semibold text-foreground tabular-nums">{n}</span> : null}
          </NavLink>))}
      </nav>
      <div className="mt-auto grid gap-2">
        <Health s={status.data} onSetup={() => setSetup(true)} />
        <Link to="/gioi-thieu" className="px-5 text-[11.5px] text-muted-foreground hover:text-foreground">Trang giới thiệu</Link>
      </div>
    </aside>
  )

  return (
    <UIContext.Provider value={ui}>
      <div className="flex min-h-dvh">
        <div className="sticky top-0 hidden h-dvh lg:block">{sidebar}</div>
        {nav && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/40" onClick={() => setNav(false)} /><div className="relative h-full w-60">{sidebar}</div></div>}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-3 border-b bg-background/70 pt-[env(safe-area-inset-top)] px-4 backdrop-blur-md max-sm:gap-2 lg:px-8">
            <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setNav(true)}><Menu /></Button>
            <Crumbs />
            <div className="flex-1" />
            {open > 0 && <Link to="/queue" className="flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 pointer-coarse:py-2.5 text-xs font-medium whitespace-nowrap"><span className="size-1.5 animate-pulse rounded-full bg-info" /><span>{open}<span className="max-sm:sr-only"> việc đang chạy</span></span></Link>}
            <Tip content={dark ? 'Giao diện sáng' : 'Giao diện tối'}><Button variant="ghost" size="icon-sm" onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</Button></Tip>
            {status.data?.mode === 'web' && <Tip content="Đăng xuất"><Button variant="ghost" size="icon-sm" onClick={() => api('auth/logout', {}).finally(() => location.reload())}><LogOut /></Button></Tip>}
          </header>
          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 max-lg:pb-[calc(6rem+env(safe-area-inset-bottom))] sm:py-7 lg:px-8">
            <OfflineBanner s={status.data} />
            <div key={loc.pathname.split('/').slice(0, 3).join('/')} className="rise">
            <Routes>
              <Route path="/" element={<Projects />} />
              <Route path="/p/:slug" element={<Project />} />
              <Route path="/p/:slug/:tab" element={<Project />} />
              <Route path="/ideas" element={<Ideas />} />
              <Route path="/ideas/:id" element={<Ideas />} />
              <Route path="/samples" element={<Samples />} />
              <Route path="/samples/:name" element={<React.Suspense fallback={null}><Sample /></React.Suspense>} />
              <Route path="/queue" element={<Queue />} />
              <Route path="*" element={<Projects />} />
            </Routes>
            </div>
          </main>
        </div>
      </div>
      <BottomNav links={links} onCreate={() => ui.openCreate()} />
      <LogSheet id={log} onClose={() => setLog(null)} />
      <CreateDialog open={create.open} preset={create.pre} onClose={() => setCreate({ open: false })} />
      <SetupDialog open={setup} onClose={() => setSetup(false)} s={status.data} />
    </UIContext.Provider>
  )
}
