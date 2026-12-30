// The first thing on the home page: what waits for you and what is running.
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Coffee } from 'lucide-react'
import { useJobs, type ProjectStatus, type ProjectSummary } from '@/lib/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { JobProgress, LogButton, StatusBadge, isOpen } from './shared'
import { KIND } from '@/lib/labels'

export const ACTION: Partial<Record<ProjectStatus, string>> = {
  pitch: 'Đọc và duyệt kịch bản', review: 'Xem và duyệt video', failed: 'Xem lỗi và thử lại', draft: 'Cần render', changes: 'Đã góp ý, chưa có bản mới',
}
const ORDER = Object.keys(ACTION) as ProjectStatus[]

export function Focus({ projects }: { projects: ProjectSummary[] }) {
  const { data: jobs = [] } = useJobs()
  const names = Object.fromEntries(projects.map(p => [p.slug, p.title]))
  const open = jobs.filter(isOpen)
  const now = open.find(j => j.status === 'running') ?? open[open.length - 1]
  const todo = projects.filter(p => !p.retired && ORDER.includes(p.status)).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))

  return (
    <div className="stagger mb-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Cần bạn xử lý</CardTitle><CardDescription>{todo.length ? `${todo.length} video đang đợi` : 'Không có gì đang đợi'}</CardDescription></div></CardHeader>
        <CardContent>
          {todo.length ? <ul className="scrollbar-thin grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto">
            {todo.map(p => <li key={p.slug}>
              <Link to={`/p/${p.slug}`} className="group flex items-center gap-3 rounded-md border bg-background/40 px-3 py-2.5 transition-colors hover:border-primary/60">
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{p.title}</div><div className="text-xs text-muted-foreground">{ACTION[p.status]}</div></div>
                <StatusBadge s={p.status} className="max-sm:hidden" /><ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </Link></li>)}
          </ul> : <div className="flex items-center gap-3 py-4 text-muted-foreground"><CheckCircle2 className="size-5 text-success" />Bạn đã xử lý hết.</div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Đang chạy</CardTitle><CardDescription>{open.length > 1 ? `còn ${open.length - 1} việc đang chờ` : 'Các việc được làm lần lượt'}</CardDescription></div>
          {now && <LogButton id={now.id} />}</CardHeader>
        <CardContent>
          {now ? <div className="grid gap-3">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-info">{KIND[now.kind]}</div>
              <div className="mt-1 line-clamp-2 font-medium">{names[now.slug] ?? (now.kind === 'ideas' ? 'Tìm ý tưởng' : now.slug)}</div>
            </div>
            <JobProgress j={now} />
          </div> : <div className="flex items-center gap-3 py-4 text-muted-foreground"><Coffee className="size-5 text-primary" />Không có việc nào đang chạy.</div>}
        </CardContent>
      </Card>
    </div>
  )
}
