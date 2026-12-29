import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FeedbackBannerProps {
  variant: 'error' | 'success' | 'info' | 'warning'
  title?: string
  message: string
  onDismiss?: () => void
  className?: string
}

export function FeedbackBanner({
  variant,
  title,
  message,
  onDismiss,
  className,
}: FeedbackBannerProps) {
  const styles = {
    error: 'border-destructive/40 bg-destructive/10 text-red-700 dark:text-red-300',
    success: 'border-accent/40 bg-accent/10 text-emerald-700 dark:text-emerald-300',
    warning: 'border-warning/40 bg-warning/10 text-amber-700 dark:text-amber-300',
    info: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  }

  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'info'
        ? Info
        : AlertCircle

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs',
        styles[variant],
        className
      )}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 space-y-0.5 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <p className="leading-relaxed break-words">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="opacity-70 hover:opacity-100 cursor-pointer p-0.5"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
