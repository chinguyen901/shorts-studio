import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...v: ClassValue[]) => twMerge(clsx(v))

export const fmtDur = (s?: number | null) =>
  s == null ? '' : s >= 3600 ? `${Math.floor(s / 3600)} g ${Math.round((s % 3600) / 60)} ph` : s >= 60 ? `${Math.round(s / 60)} phút` : `${Math.round(s)} giây`

export const safeUrl = (u?: string) => (/^https?:\/\//i.test(u || '') ? u! : '#')

export const pct = (p?: [number, number] | null) => (p && p[1] ? Math.round((p[0] / p[1]) * 100) : null)
