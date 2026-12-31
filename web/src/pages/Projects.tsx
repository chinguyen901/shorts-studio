import * as React from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, Plus, Search, ImageOff, Clock, Film, Star } from 'lucide-react'
import { useProjects, fileUrl, type ProjectSummary, type ProjectStatus } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Skeleton, EmptyState } from '@/components/ui/misc'
import { PageHeader, StatusBadge } from '@/components/shared'
import { StepBars } from '@/components/Steps'
import { useUI } from '@/components/ui-context'
import { cn } from '@/lib/utils'
import { Focus } from '@/components/Focus'
const Stats = React.lazy(() => import('@/components/Overview'))

const FILTERS: [string, string, ProjectStatus[] | null][] = [
  ['all', 'Tất cả', null], ['review', 'Chờ duyệt', ['pitch', 'review']], ['work', 'Đang làm', ['new', 'writing', 'checking', 'rendering', 'draft']],
  ['changes', 'Cần sửa', ['changes', 'failed']], ['approved', 'Đã duyệt', ['approved']],
]

function ProjectCard({ p }: { p: ProjectSummary }) {
  return (
    <Link to={`/p/${p.slug}`} className="group">
      <Card className="overflow-hidden transition-all group-hover:-translate-y-0.5 group-hover:border-primary/60 group-hover:shadow-[0_12px_32px_-14px_var(--glow)]">
        <div className="relative aspect-[9/16] overflow-hidden bg-muted">
          {p.thumb ? <img src={fileUrl(p.slug, p.thumb)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
            : <div className="absolute inset-0 grid place-items-center text-muted-foreground"><ImageOff className="size-6 opacity-50" /></div>}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-1 p-2 sm:p-2.5">
            <StatusBadge s={p.status} className="bg-card/95 backdrop-blur shadow-sm" />
            {p.versions > 0 && <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur">v{p.versions}</span>}
          </div>
          {p.retired && <div className="absolute inset-x-0 bottom-0 bg-black/60 px-2.5 py-1 text-[11px] text-white">Bản cũ · chỉ xem</div>}
        </div>
        <div className="p-2.5 sm:p-3.5">
          <div className="mb-2"><StepBars s={p.status} /></div>
          <div className="line-clamp-2 min-h-[2.6em] text-[13.5px] font-medium leading-snug">{p.title}</div>
          <div className="mt-2 flex items-center gap-2.5 whitespace-nowrap max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1 text-[11.5px] text-muted-foreground">
            {p.duration ? <span className="flex items-center gap-1"><Film className="size-3" />{Math.round(p.duration)} s</span> : null}
            {p.story != null && <span className={cn('flex items-center gap-1', p.story < 17 && 'text-danger')}><Star className="size-3" />{p.story}/25</span>}
            <span className="ml-auto flex items-center gap-1"><Clock className="size-3" />{p.updated.slice(5, 10)}</span>
          </div>
        </div>
      </Card>
    </Link>
  )
}

export default function Projects() {
  const { data, isLoading } = useProjects()
  const ui = useUI()
  const [q, setQ] = React.useState('')
  const [f, setF] = React.useState('all')
  const list = data ?? []
  const count = (s: ProjectStatus[] | null) => s ? list.filter(p => s.includes(p.status)).length : list.length
  const want = FILTERS.find(x => x[0] === f)![2]
  const shown = list.filter(p => (!want || want.includes(p.status)) && (!q || (p.title + ' ' + p.slug + ' ' + p.worlds.join(' ')).toLowerCase().includes(q.toLowerCase())))

  return (
    <>
      <PageHeader title="Dự án video" description="Claude đề xuất kịch bản, bạn duyệt; máy dựng video, bạn duyệt lần nữa rồi đăng."
        actions={<Button className="max-lg:hidden" onClick={() => ui.openCreate()}><Plus />Tạo video mới</Button>} />
      {list.length > 0 && <Focus projects={list} />}
      {list.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="surface no-scrollbar flex max-w-full overflow-x-auto rounded-full border bg-card p-1">
            {FILTERS.map(([k, l, s]) => (
              <button key={k} onClick={() => setF(k)} className={cn('whitespace-nowrap rounded-full px-3 py-1.5 pointer-coarse:py-2.5 text-[13px] transition-colors cursor-pointer', f === k ? 'bg-primary font-medium text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {l}<span className="ml-1.5 text-xs opacity-70 tabular-nums">{count(s)}</span>
              </button>))}
          </div>
          <div className="relative ml-auto w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Tìm dự án…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
        </div>
      )}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] sm:gap-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[3/4.6]" />)}</div>
      ) : !list.length ? (
        <Card><EmptyState icon={<Clapperboard />} title="Chưa có video nào" action={<Button onClick={() => ui.openCreate()}><Plus />Tạo video đầu tiên</Button>}>
          Gõ một tiêu đề “Nếu một ngày…”. Claude sáng tác truyện, viết kịch bản và dựng cảnh; máy render và kiểm tra rủi ro trước khi bạn duyệt.
        </EmptyState></Card>
      ) : !shown.length ? (
        <Card><EmptyState icon={<Search />} title="Không có dự án khớp">Thử bỏ bộ lọc hoặc đổi từ khóa.</EmptyState></Card>
      ) : (
        <div key={f} className="stagger grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] sm:gap-5">{shown.map(p => <ProjectCard key={p.slug} p={p} />)}</div>
      )}
      {list.length > 0 && <React.Suspense fallback={null}><Stats projects={list} /></React.Suspense>}
    </>
  )
}
