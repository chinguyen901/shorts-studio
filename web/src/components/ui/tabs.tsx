import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export const TabsContent = ({ className, ...p }: T.TabsContentProps) => <T.Content className={cn('outline-none', className)} {...p} />
export const TabsList = ({ className, ...p }: T.TabsListProps) =>
  <T.List className={cn('surface flex w-fit max-w-full gap-1 rounded-full border bg-card p-1 overflow-x-auto scrollbar-thin', className)} {...p} />
export const TabsTrigger = ({ className, ...p }: T.TabsTriggerProps) =>
  <T.Trigger className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_6px_18px_-8px_var(--glow)] [&_svg]:size-4', className)} {...p} />
