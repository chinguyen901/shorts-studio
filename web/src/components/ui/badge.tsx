import * as React from 'react'
import { cn } from '@/lib/utils'
import type { Tone } from '@/lib/labels'

const TONE: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  info: 'bg-info/12 text-info border-info/25',
  violet: 'bg-violet/12 text-violet border-violet/25',
  warning: 'bg-warning/15 text-[color-mix(in_oklch,var(--warning)_75%,var(--foreground))] border-warning/30',
  danger: 'bg-danger/12 text-danger border-danger/25',
  success: 'bg-success/12 text-success border-success/25',
  primary: 'bg-primary/12 text-primary border-primary/25',
}

export function Badge({ tone = 'neutral', dot, className, children, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap', TONE[tone], className)} {...p}>
      {dot && <span className={cn('size-1.5 rounded-full bg-current', (tone === 'info' || tone === 'violet') && 'animate-pulse')} />}
      {children}
    </span>
  )
}
