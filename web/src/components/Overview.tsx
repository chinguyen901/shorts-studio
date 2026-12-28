// The top of the projects page: what is running, what waits for you, and how the studio has been doing.
// Every number comes from the job queue and the project list. Loaded lazily (recharts is large).
import * as React from 'react'
import { Link } from 'react-router-dom'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, CheckCircle2, ChevronDown, Coffee } from 'lucide-react'
import { useJobs, type Job, type ProjectStatus, type ProjectSummary } from '@/lib/api'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Progress } from './ui/misc'
import { JobProgress, LogButton, StatusBadge, isOpen } from './shared'
import { KIND } from '@/lib/labels'
import { cn } from '@/lib/utils'

const ACTION: Partial<Record<ProjectStatus, string>> = {
  pitch: 'Đọc và duyệt kịch bản', review: 'Xem và duyệt video', failed: 'Xem lỗi và thử lại', draft: 'Cần render', changes: 'Đã góp ý, chưa có bản mới',
}
const ORDER = Object.keys(ACTION) as ProjectStatus[]

const GROUPS: [string, ProjectStatus[]][] = [
  ['Đang làm', ['new', 'writing', 'checking', 'rendering']], ['Chờ render', ['draft']], ['Chờ duyệt', ['pitch', 'review']],
  ['Cần sửa', ['changes']], ['Đã duyệt', ['approved']], ['Lỗi', ['failed']],
]

/** Minutes Claude worked and minutes of rendering, for the last 7 days that had a finished job. */
function activity(jobs: Job[]) {
  const days = new Map<string, { day: string; claude: number; render: number }>()
  for (const j of jobs) {
    if (!j.secs) continue
    const key = (j.started || j.created).slice(0, 10)
    const d = days.get(key) ?? { day: `${key.slice(8)}/${key.slice(5, 7)}`, claude: 0, render: 0 }
    d[j.kind === 'render' ? 'render' : 'claude'] += j.secs / 60
    days.set(key, d)
  }
  return [...days].filter(([, d]) => d.claude + d.render >= 0.5).sort(([a], [b]) => a.localeCompare(b)).slice(-7)
    .map(([, d]) => ({ day: d.day, claude: Math.round(d.claude), render: Math.round(d.render) }))
}

function Ring({ done, total }: { done: number; total: number }) {
  const r = 52, c = 2 * Math.PI * r, share = total ? done / total : 0
  return (
    <div className="relative mx-auto size-36">
      <svg viewBox="0 0 128 128" className="size-full -rotate-90" role="img" aria-label={`${done} trên ${total} video đã duyệt`}>
        <circle cx="64" cy="64" r={r} fill="none" stroke="var(--muted)" strokeWidth="12" />
        {done > 0 && <circle cx="64" cy="64" r={r} fill="none" stroke="var(--chart-1)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`} style={{ filter: 'drop-shadow(0 0 6px var(--glow))' }} />}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="text-2xl font-semibold tabular-nums">{Math.round(share * 100)}%</div>
        <div className="text-[11.5px] text-muted-foreground tabular-nums">{done}/{total} video</div>
      </div>
    </div>
  )
}

const Key = ({ color, line, children }: { color: string; line?: boolean; children: React.ReactNode }) =>
  <span className="flex items-center gap-1.5"><span className={line ? 'h-0.5 w-4 rounded-full' : 'size-2.5 rounded-[3px]'} style={{ background: color }} />{children}</span>

export default function Overview({ projects }: { projects: ProjectSummary[] }) {
  const { data: jobs = [] } = useJobs()
  const [stats, setStats] = React.useState(false)   // phones: the charts wait behind a button, the videos come first
  const later = cn(!stats && 'max-sm:hidden')
  const names = Object.fromEntries(projects.map(p => [p.slug, p.title]))
  const open = jobs.filter(isOpen)
  const now = open.find(j => j.status === 'running') ?? open[open.length - 1]
  const todo = projects.filter(p => !p.retired && ORDER.includes(p.status)).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
  const done = projects.filter(p => p.status === 'approved').length
  const days = activity(jobs)
  const counts = GROUPS.map(([label, s]) => [label, projects.filter(p => s.includes(p.status)).length] as const)
  const max = Math.max(1, ...counts.map(c => c[1]))

  return (
    <div className="mb-8 grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_280px]">
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Đang chạy</CardTitle><CardDescription>{open.length > 1 ? `còn ${open.length - 1} việc đang chờ` : 'Claude và máy render làm lần lượt'}</CardDescription></div>
          {now && <LogButton id={now.id} />}</CardHeader>
        <CardContent>
          {now ? <div className="grid gap-3">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-info">{KIND[now.kind]}</div>
              <div className="mt-1 line-clamp-2 font-medium">{names[now.slug] ?? (now.kind === 'ideas' ? 'Tìm ý tưởng' : now.slug)}</div>
            </div>
            <JobProgress j={now} />
          </div> : <div className="flex items-center gap-3 py-4 text-[13px] text-muted-foreground"><Coffee className="size-5 text-primary" />Không có việc nào đang chạy.</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Cần bạn xử lý</CardTitle><CardDescription>{todo.length ? `${todo.length} dự án đang đợi` : 'Không có gì đang đợi'}</CardDescription></div></CardHeader>
        <CardContent>
          {todo.length ? <ul className="scrollbar-thin grid max-h-44 max-sm:max-h-60 grid-cols-1 gap-1.5 overflow-y-auto">
            {todo.map(p => <li key={p.slug}>
              <Link to={`/p/${p.slug}`} className="group flex items-center gap-3 rounded-md border bg-background/40 px-3 py-2 transition-colors hover:border-primary/60">
                <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-medium">{p.title}</div><div className="text-[11.5px] text-muted-foreground">{ACTION[p.status]}</div></div>
                <StatusBadge s={p.status} className="max-sm:hidden" /><ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
              </Link></li>)}
          </ul> : <div className="flex items-center gap-3 py-4 text-[13px] text-muted-foreground"><CheckCircle2 className="size-5 text-success" />Bạn đã xử lý hết.</div>}
        </CardContent>
      </Card>

      <Button variant="outline" className="sm:hidden" aria-expanded={stats} onClick={() => setStats(!stats)}>
        {stats ? 'Ẩn thống kê' : 'Xem thống kê'}<ChevronDown className={cn('transition-transform', stats && 'rotate-180')} /></Button>

      <Card className={later}>
        <CardHeader><div className="flex-1"><CardTitle>Đã duyệt</CardTitle></div></CardHeader>
        <CardContent><Ring done={done} total={projects.length} /></CardContent>
      </Card>

      <Card className={cn('xl:col-span-2', later)}>
        <CardHeader><div className="flex-1"><CardTitle>Hoạt động gần đây</CardTitle><CardDescription>Số phút mỗi ngày</CardDescription></div>
          <div className="flex gap-4 text-xs text-muted-foreground"><Key color="var(--chart-1)">Claude</Key><Key color="var(--chart-2)" line>Render</Key></div></CardHeader>
        <CardContent>
          {days.length ? <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={days} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11.5 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11.5 }} />
                <Tooltip cursor={{ fill: 'var(--accent)', opacity: 0.5 }} formatter={(v, n) => [`${v} phút`, n]}
                  contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12.5 }} itemStyle={{ color: 'var(--foreground)' }} />
                <Bar dataKey="claude" name="Claude" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                <Line dataKey="render" name="Render" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 4, fill: 'var(--chart-2)', stroke: 'var(--card)', strokeWidth: 2 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div> : <p className="py-10 text-center text-[13px] text-muted-foreground">Chưa có việc nào chạy xong.</p>}
        </CardContent>
      </Card>

      <Card className={later}>
        <CardHeader><div className="flex-1"><CardTitle>Dự án theo trạng thái</CardTitle></div></CardHeader>
        <CardContent className="grid gap-2.5">
          {counts.map(([label, n]) => <div key={label}>
            <div className="mb-1 flex justify-between text-[12.5px]"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{n}</span></div>
            <Progress value={(n / max) * 100} />
          </div>)}
        </CardContent>
      </Card>
    </div>
  )
}
