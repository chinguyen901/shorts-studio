import { Link } from 'react-router-dom'
import { ListTodo, Lightbulb, Target } from 'lucide-react'
import { useJobs, useProjects } from '@/lib/api'
import { Card } from '@/components/ui/card'
import { EmptyState, Skeleton, Table, Stat } from '@/components/ui/misc'
import { PageHeader, JobBadge, JobProgress, LogButton, CancelButton, isOpen } from '@/components/shared'
import { KIND } from '@/lib/labels'
import { fmtDur } from '@/lib/utils'

export default function Queue() {
  const { data: jobs, isLoading } = useJobs()
  const { data: projects = [] } = useProjects()
  const names = Object.fromEntries(projects.map(p => [p.slug, p.title]))
  const list = jobs ?? []
  const open = list.filter(isOpen)
  const done = list.filter(j => j.status === 'done').length, failed = list.filter(j => j.status === 'failed').length

  return (
    <>
      <PageHeader title="Hàng đợi" description={open.length ? `${open.length} việc đang chạy hoặc chờ · chạy lần lượt từng việc` : 'Không có việc nào đang chạy'} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Đang chạy" value={list.filter(j => j.status === 'running').length} tone="text-info" />
        <Stat label="Đang chờ" value={list.filter(j => j.status === 'queued').length} tone="text-warning" />
        <Stat label="Xong" value={done} tone="text-success" />
        <Stat label="Lỗi" value={failed} tone={failed ? 'text-danger' : ''} />
      </div>
      <Card>
        {isLoading ? <div className="grid gap-3 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-10" />)}</div>
          : !list.length ? <EmptyState icon={<ListTodo />} title="Chưa có việc nào">Việc viết kịch bản, render, kiểm tra và phân tích hiện ở đây.</EmptyState>
          : <Table stack head={['Dự án', 'Việc', 'Tiến độ', 'Thời gian', '']}>
            {list.map(j => (
              <tr key={j.id}>
                <td className="max-w-64">
                  {j.kind === 'ideas' ? <Link to={`/ideas/${j.id}`} className="flex items-center gap-1.5 font-medium hover:text-primary"><Lightbulb className="size-3.5" />Ý tưởng</Link>
                    : j.kind === 'sample' ? <Link to={`/samples/${j.slug}`} className="flex items-center gap-1.5 font-medium hover:text-primary"><Target className="size-3.5" />{j.slug}</Link>
                    : <Link to={`/p/${j.slug}`} className="block truncate font-medium hover:text-primary">{names[j.slug] ?? j.slug}</Link>}
                </td>
                <td><div>{KIND[j.kind] ?? j.kind}</div>{j.note && <div className="text-xs text-muted-foreground">{j.note}</div>}</td>
                <td className="w-[32%] min-w-48 max-sm:col-span-2">{j.status === 'running' ? <JobProgress j={j} /> : <JobBadge s={j.status} />}</td>
                <td className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{j.started || j.created}{j.secs ? <div>{fmtDur(j.secs)}</div> : null}</td>
                <td className="whitespace-nowrap text-right max-sm:col-span-2"><div className="flex justify-end gap-1.5"><LogButton id={j.id} />{isOpen(j) && <CancelButton id={j.id} />}</div></td>
              </tr>))}
          </Table>}
      </Card>
    </>
  )
}
