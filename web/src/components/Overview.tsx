// The statistics at the bottom of the projects page, folded away: how the studio has been doing.
// Every number comes from the job queue and the project list. Loaded lazily (recharts is large).
import * as React from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, ChevronDown } from 'lucide-react'
import { useJobs, type Job, type ProjectStatus, type ProjectSummary } from '@/lib/api'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Progress } from './ui/misc'
import { cn } from '@/lib/utils'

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
  const [stats, setStats] = React.useState(false)
  const done = projects.filter(p => p.status === 'approved').length
  const days = activity(jobs)
  const counts = GROUPS.map(([label, s]) => [label, projects.filter(p => s.includes(p.status)).length] as const)
  const max = Math.max(1, ...counts.map(c => c[1]))

  return (
    <div className="mt-10">
      <Button variant="outline" aria-expanded={stats} onClick={() => setStats(!stats)}><BarChart3 />{stats ? 'Ẩn thống kê' : 'Xem thống kê'}<ChevronDown className={cn('transition-transform', stats && 'rotate-180')} /></Button>
      {stats && <div className="stagger mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_280px]">
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Đã duyệt</CardTitle></div></CardHeader>
        <CardContent><Ring done={done} total={projects.length} /></CardContent>
      </Card>

      <Card className="xl:col-span-2">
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

      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Dự án theo trạng thái</CardTitle></div></CardHeader>
        <CardContent className="grid gap-2.5">
          {counts.map(([label, n]) => <div key={label}>
            <div className="mb-1 flex justify-between text-[12.5px]"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{n}</span></div>
            <Progress value={(n / max) * 100} />
          </div>)}
        </CardContent>
      </Card>
      </div>}
    </div>
  )
}
