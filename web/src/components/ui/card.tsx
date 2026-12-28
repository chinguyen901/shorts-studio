import * as React from 'react'
import { cn } from '@/lib/utils'

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('surface rounded-lg border bg-card text-card-foreground', className)} {...p} />
export const CardHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('flex items-start gap-3 px-4 sm:px-5 pt-4 pb-3 max-sm:flex-wrap max-sm:[&>.flex-1]:basis-44', className)} {...p} />
export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) =>
  <h3 className={cn('text-[15px] font-semibold tracking-tight leading-tight', className)} {...p} />
export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) =>
  <p className={cn('text-[13px] text-muted-foreground mt-1', className)} {...p} />
export const CardContent = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('px-4 sm:px-5 pb-5', className)} {...p} />
