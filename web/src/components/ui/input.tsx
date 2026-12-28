import * as React from 'react'
import { cn } from '@/lib/utils'

const field = 'w-full rounded-md border border-input bg-background/60 px-3 text-sm pointer-coarse:text-base shadow-xs outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:opacity-50'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  <input ref={ref} className={cn(field, 'h-9 pointer-coarse:h-11 file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium', className)} {...p} />)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) =>
  <textarea ref={ref} className={cn(field, 'min-h-20 py-2 resize-y leading-relaxed', className)} {...p} />)
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) =>
  <select ref={ref} className={cn(field, 'h-9 pointer-coarse:h-11 pr-8 appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23888%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-no-repeat bg-[right_0.6rem_center] cursor-pointer', className)} {...p} />)
Select.displayName = 'Select'

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) =>
  <label className={cn('text-[13px] font-medium leading-none', className)} {...p} />

export function Field({ label, hint, children, className }: { label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <div className={cn('grid gap-1.5', className)}><Label>{label}{hint && <span className="ml-1.5 font-normal text-muted-foreground">{hint}</span>}</Label>{children}</div>
}

export function Check({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('flex items-start gap-2.5 text-[13px] cursor-pointer select-none pointer-coarse:py-1.5', className)}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 pointer-coarse:size-5 accent-[var(--primary)] cursor-pointer" />
      <span>{children}</span>
    </label>
  )
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('rounded-full border px-3 py-1 text-[12.5px] transition-colors cursor-pointer pointer-coarse:min-h-10 pointer-coarse:px-3.5', on ? 'glow bg-primary text-primary-foreground border-primary' : 'bg-card/60 hover:bg-accent')}>
      {children}
    </button>
  )
}
