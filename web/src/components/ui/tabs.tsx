import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export const TabsContent = ({ className, ...p }: T.TabsContentProps) => <T.Content className={cn('outline-none', className)} {...p} />
export const TabsList = ({ className, ...p }: T.TabsListProps) =>
  <T.List className={cn('flex gap-1 border-b overflow-x-auto scrollbar-thin', className)} {...p} />
export const TabsTrigger = ({ className, ...p }: T.TabsTriggerProps) =>
  <T.Trigger className={cn('relative -mb-px inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[13.5px] font-medium text-muted-foreground border-b-2 border-transparent transition-colors hover:text-foreground cursor-pointer data-[state=active]:text-foreground data-[state=active]:border-primary [&_svg]:size-4', className)} {...p} />
