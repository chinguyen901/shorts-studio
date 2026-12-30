import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

/** Centred on wide screens, a bottom sheet on phones. side: 'right' is a full-height sheet, 'full' the whole screen. */
export function DialogContent({ className, children, side, ...p }: D.DialogContentProps & { side?: 'right' | 'full' }) {
  return (
    <D.Portal>
      <D.Overlay className="overlay fixed inset-0 z-50 bg-[oklch(0.1_0.04_268/0.65)] backdrop-blur-[3px]" />
      <D.Content
        className={cn('surface fixed z-50 bg-card border shadow-2xl outline-none flex flex-col',
          side === 'right' ? 'sheet-right inset-y-0 right-0 w-full max-w-3xl pt-[env(safe-area-inset-top)]'
            : side === 'full' ? 'overlay inset-0 border-0 bg-black bg-none'
            : 'dialog max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:rounded-t-2xl max-sm:border-b-0 sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[calc(100%-2rem)] sm:max-w-xl sm:max-h-[90vh] sm:rounded-xl',
          className)} {...p}>
        {children}
        <D.Close className={cn('absolute right-3.5 top-3.5 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer pointer-coarse:right-2 pointer-coarse:top-2 pointer-coarse:p-3',
          side === 'right' && 'mt-[env(safe-area-inset-top)]', side === 'full' && 'top-[max(0.75rem,env(safe-area-inset-top))] bg-black/60 text-white')}><X className="size-4" /><span className="sr-only">Đóng</span></D.Close>
      </D.Content>
    </D.Portal>
  )
}
export const DialogHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-4 sm:px-6 pt-5 pb-4 border-b pr-12 sm:pr-12', className)} {...p} />
export const DialogBody = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-4 sm:px-6 py-5 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin flex-1', className)} {...p} />
export const DialogFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-4 sm:px-6 py-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] border-t flex items-center justify-end gap-2', className)} {...p} />
export const DialogTitle = ({ className, ...p }: D.DialogTitleProps) => <D.Title className={cn('text-[17px] font-semibold tracking-tight', className)} {...p} />
export const DialogDescription = ({ className, ...p }: D.DialogDescriptionProps) => <D.Description className={cn('text-[13px] text-muted-foreground mt-1', className)} {...p} />
