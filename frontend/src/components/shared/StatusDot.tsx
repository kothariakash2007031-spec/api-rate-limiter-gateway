import { cn } from '@/lib/utils'

interface StatusDotProps {
  status: 'online' | 'offline' | 'unknown' | 'warning'
  className?: string
}

export function StatusDot({ status, className }: StatusDotProps) {
  const color =
    status === 'online'
      ? 'bg-emerald-500'
      : status === 'offline'
        ? 'bg-red-500'
        : status === 'warning'
          ? 'bg-amber-500'
          : 'bg-slate-400'

  return (
    <span className={cn('relative inline-flex h-2 w-2 shrink-0', className)} aria-hidden="true">
      {status === 'online' && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
      )}
      <span className={cn('relative inline-flex h-2 w-2 rounded-full', color)} />
    </span>
  )
}
