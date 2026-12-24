import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

export function DialogContent({ className, children, side, ...p }: D.DialogContentProps & { side?: 'right' }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-[oklch(0.1_0.04_268/0.65)] backdrop-blur-[3px] data-[state=open]:animate-in" />
      <D.Content
        className={cn('surface fixed z-50 bg-card border shadow-2xl outline-none flex flex-col',
          side === 'right' ? 'inset-y-0 right-0 w-full max-w-3xl' : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-xl max-h-[90vh] rounded-xl',
          className)} {...p}>
        {children}
        <D.Close className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"><X className="size-4" /><span className="sr-only">Đóng</span></D.Close>
      </D.Content>
    </D.Portal>
  )
}
export const DialogHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-6 pt-5 pb-4 border-b pr-12', className)} {...p} />
export const DialogBody = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-6 py-5 overflow-y-auto scrollbar-thin flex-1', className)} {...p} />
export const DialogFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-6 py-4 border-t flex items-center justify-end gap-2', className)} {...p} />
export const DialogTitle = ({ className, ...p }: D.DialogTitleProps) => <D.Title className={cn('text-[17px] font-semibold tracking-tight', className)} {...p} />
export const DialogDescription = ({ className, ...p }: D.DialogDescriptionProps) => <D.Description className={cn('text-[13px] text-muted-foreground mt-1', className)} {...p} />
