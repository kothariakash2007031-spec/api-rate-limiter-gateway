import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors',
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-secondary-foreground',
        success: 'border-accent/35 bg-accent/15 text-emerald-700 dark:text-emerald-400',
        destructive: 'border-destructive/35 bg-destructive/15 text-red-700 dark:text-red-400',
        warning: 'border-warning/35 bg-warning/15 text-amber-700 dark:text-amber-400',
        info: 'border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-400',
        outline: 'border-border text-muted-foreground bg-transparent',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
