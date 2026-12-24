import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const button = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'glow bg-primary text-primary-foreground hover:brightness-110',
        success: 'bg-success text-white shadow-sm hover:bg-success/90',
        outline: 'border bg-card/60 hover:bg-accent hover:border-primary/50',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent',
        destructive: 'text-danger hover:bg-danger/10',
        link: 'text-primary underline-offset-4 hover:underline px-0',
      },
      size: { default: 'h-9 px-4', sm: 'h-8 px-3 text-[13px]', xs: 'h-7 px-2.5 text-xs', lg: 'h-10 px-5', icon: 'size-9', 'icon-sm': 'size-8' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> { asChild?: boolean }

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const C = asChild ? Slot : 'button'
  return <C ref={ref} className={cn(button({ variant, size }), className)} {...props} />
})
Button.displayName = 'Button'
