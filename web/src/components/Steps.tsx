import { Check } from 'lucide-react'
import type { ProjectStatus } from '@/lib/api'
import { cn } from '@/lib/utils'

/** Where a video is on its way out: script, build, review, publish. */
export const STEP_NAMES = ['Kịch bản', 'Dựng video', 'Duyệt', 'Đăng']
export const stepOf = (s: ProjectStatus, hasScript = true) =>
  s === 'approved' ? 3 : s === 'review' || s === 'changes' ? 2 : s === 'draft' || s === 'rendering' || s === 'checking' ? 1 : s === 'failed' && hasScript ? 1 : 0

/** Four small bars for a project card. */
export function StepBars({ s }: { s: ProjectStatus }) {
  const at = stepOf(s)
  return (
    <div className="flex gap-1" role="img" aria-label={`Bước ${at + 1}/4: ${STEP_NAMES[at]}`}>
      {STEP_NAMES.map((n, i) => <span key={n} className={cn('h-1 flex-1 rounded-full transition-colors', i < at || s === 'approved' ? 'bg-success' : i === at ? (s === 'failed' || s === 'changes' ? 'bg-danger' : 'bg-primary') : 'bg-muted')} />)}
    </div>
  )
}

export function Stepper({ s, hasScript }: { s: ProjectStatus; hasScript: boolean }) {
  const at = stepOf(s, hasScript), done = s === 'approved' ? 3 : at
  return (
    <ol className="flex items-center gap-2">
      {STEP_NAMES.map((n, i) => (
        <li key={n} aria-current={i === at ? 'step' : undefined} className={cn('flex items-center gap-2', i < 3 && 'flex-1')}>
          <span className={cn('grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold transition-colors',
            i < done ? 'border-success bg-success text-white' : i === at ? 'glow border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}>
            {i < done ? <Check className="size-3.5" /> : i + 1}</span>
          <span className={cn('whitespace-nowrap text-[13px]', i === at ? 'font-semibold' : 'text-muted-foreground max-sm:sr-only')}>{n}</span>
          {i < 3 && <span className={cn('h-0.5 flex-1 rounded-full', i < done ? 'bg-success' : 'bg-muted')} />}
        </li>))}
    </ol>
  )
}
