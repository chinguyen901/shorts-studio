import * as React from 'react'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Progress } from './ui/misc'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from './ui/dialog'
import { useAction, useLog, type Job, type JobStatus, type ProjectStatus } from '@/lib/api'
import { JST, JST_TONE, KIND, STATUS, STATUS_TONE } from '@/lib/labels'
import { fmtDur, pct } from '@/lib/utils'
import { useUI } from './ui-context'
import { ScrollText, X } from 'lucide-react'

export const StatusBadge = ({ s, className }: { s: ProjectStatus; className?: string }) =>
  <Badge tone={STATUS_TONE[s] ?? 'neutral'} dot className={className}>{STATUS[s] ?? s}</Badge>

export const JobBadge = ({ s }: { s: JobStatus }) => <Badge tone={JST_TONE[s]} dot>{JST[s]}</Badge>

export const isOpen = (j: Job) => j.status === 'running' || j.status === 'queued'

/** Progress of one job: frames + ETA for renders, an indeterminate bar for Claude work. */
export function JobProgress({ j }: { j: Job }) {
  const p = pct(j.progress)
  if (j.status === 'queued') return <div className="text-xs text-muted-foreground">Chờ các việc trước xong</div>
  return (
    <div className="grid gap-1.5">
      <Progress value={p} indeterminate={p == null} />
      <div className="text-xs text-muted-foreground tabular-nums">
        {p != null ? <>{p}% · khung {j.progress![0]}/{j.progress![1]}{j.eta != null && <> · còn khoảng {fmtDur(j.eta)}</>}</>
          : j.kind === 'render' ? 'Đang tạo giọng đọc và dựng cảnh…' : 'Claude đang làm việc, mở nhật ký để xem từng bước'}
      </div>
    </div>
  )
}

export function CancelButton({ id, size = 'xs' }: { id: string; size?: 'xs' | 'sm' }) {
  const act = useAction()
  const [ask, setAsk] = React.useState(false)
  return (
    <>
      <Button variant="destructive" size={size} onClick={() => setAsk(true)}><X />Hủy</Button>
      <Dialog open={ask} onOpenChange={setAsk}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Hủy việc này?</DialogTitle><DialogDescription>Việc đang chạy sẽ dừng lại. Phần đã làm xong không bị xóa.</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsk(false)}>Để chạy tiếp</Button>
            <Button variant="outline" className="border-danger/50 text-danger" onClick={() => { setAsk(false); act.mutate({ path: `jobs/${id}/cancel`, ok: 'Đã hủy' }) }}><X />Hủy việc</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function LogButton({ id, size = 'xs' }: { id: string; size?: 'xs' | 'sm' }) {
  const ui = useUI()
  return <Button variant="outline" size={size} onClick={() => ui.openLog(id)}><ScrollText />Nhật ký</Button>
}

/** Running job banner on a project or idea page. */
export function ActiveJob({ jobs }: { jobs: Job[] }) {
  const j = [...jobs].reverse().find(isOpen)
  if (!j) return null
  return (
    <div className="surface rounded-lg border border-primary/40 bg-card px-4 py-3.5 mb-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-2.5">
        <span className="font-medium">{KIND[j.kind]}</span>
        <JobBadge s={j.status} />
        {j.note && <span className="text-xs text-muted-foreground truncate">{j.note}</span>}
        <div className="ml-auto flex gap-2"><LogButton id={j.id} /><CancelButton id={j.id} /></div>
      </div>
      <JobProgress j={j} />
    </div>
  )
}

/** Live job log in a side sheet; follows the end unless the user scrolled up. */
export function LogSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data } = useLog(id)
  const ref = React.useRef<HTMLPreElement>(null)
  const atEnd = React.useRef(true)
  React.useEffect(() => { const el = ref.current; if (el && atEnd.current) el.scrollTop = el.scrollHeight }, [data?.log])
  return (
    <Dialog open={!!id} onOpenChange={o => !o && onClose()}>
      <DialogContent side="right">
        <DialogHeader><DialogTitle>Nhật ký</DialogTitle><DialogDescription>Việc {id} · tự cập nhật mỗi 2 giây</DialogDescription></DialogHeader>
        <DialogBody className="p-0 bg-[#0f1115]">
          <pre ref={ref} onScroll={e => { const el = e.currentTarget; atEnd.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 40 }}
            className="h-full overflow-auto scrollbar-thin p-5 font-mono text-[12px] leading-relaxed text-zinc-300 whitespace-pre-wrap">
            {data ? data.log || '(trống)' : 'Đang tải…'}
          </pre>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

export function PageHeader({ title, description, actions, children }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1 max-sm:basis-full">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-[13.5px] text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{actions}</div>}
    </div>
  )
}

/** Full-screen picture: fitted first, tap to enlarge and drag around. */
export function ZoomDialog({ src, title, onClose }: { src: string | null; title: string; onClose: () => void }) {
  const [big, setBig] = React.useState(false)
  React.useEffect(() => setBig(false), [src])
  return (
    <Dialog open={!!src} onOpenChange={o => !o && onClose()}>
      <DialogContent side="full" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="flex size-full overflow-auto">
          {src && <img src={src} alt="" onClick={() => setBig(!big)}
            className={big ? 'm-auto w-[250%] sm:w-[160%] max-w-none shrink-0 cursor-zoom-out' : 'm-auto max-h-full max-w-full cursor-zoom-in object-contain'} />}
        </div>
      </DialogContent>
    </Dialog>
  )
}

