import * as React from 'react'
import * as TT from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'

export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('animate-pulse rounded-md bg-muted', className)} {...p} />

export function Progress({ value, className, indeterminate }: { value?: number | null; className?: string; indeterminate?: boolean }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full bg-gradient-to-r from-primary to-info shadow-[0_0_10px_var(--glow)] transition-[width] duration-500', indeterminate && 'w-1/3 animate-[slide_1.4s_ease-in-out_infinite] opacity-70')}
        style={indeterminate ? undefined : { width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
    </div>
  )
}

export function Tip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  return (
    <TT.Root delayDuration={250}>
      <TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal><TT.Content sideOffset={6} className="z-50 max-w-xs rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background shadow-md">{content}</TT.Content></TT.Portal>
    </TT.Root>
  )
}

export function EmptyState({ icon, title, children, action, className }: { icon: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center px-6 py-14', className)}>
      <div className="mb-4 grid size-14 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary shadow-[0_0_24px_-6px_var(--glow)] [&_svg]:size-6">{icon}</div>
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-[13.5px] text-muted-foreground">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: string }) {
  return (
    <div className="surface rounded-lg border bg-card px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('mt-1 text-xl font-semibold tabular-nums tracking-tight', tone)}>{value ?? '–'}</div>
      {hint && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function KV({ rows }: { rows: [React.ReactNode, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
      {rows.map(([k, v], i) => <React.Fragment key={i}><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{v}</dd></React.Fragment>)}
    </dl>
  )
}

/** stack: on phones each row becomes a card, its cells labelled with the column names. */
export function Table({ head, children, className, stack }: { head: React.ReactNode[]; children: React.ReactNode; className?: string; stack?: boolean }) {
  const rows = !stack ? children : React.Children.map(children, tr => !React.isValidElement<{ children?: React.ReactNode }>(tr) ? tr
    : React.cloneElement(tr, undefined, React.Children.toArray(tr.props.children).map((td, i) =>
      React.isValidElement(td) && typeof head[i] === 'string' && head[i] ? React.cloneElement(td, { 'data-label': head[i] } as object) : td)))
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className={cn('w-full text-[13px]', stack && 'stack')}>
        <thead><tr className="border-b">{head.map((h, i) => <th key={i} className="h-10 px-4 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="[&_tr]:border-b [&_tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_tr:hover]:bg-muted/40">{rows}</tbody>
      </table>
    </div>
  )
}
