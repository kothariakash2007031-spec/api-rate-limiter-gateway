import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface CopyButtonProps {
  value: string
  label?: string
  size?: 'sm' | 'iconSm'
  variant?: 'outline' | 'ghost' | 'secondary'
  className?: string
}

export function CopyButton({
  value,
  label,
  size = 'iconSm',
  variant = 'ghost',
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Fallback for non-HTTPS local contexts
      const el = document.createElement('textarea')
      el.value = value
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={label ? 'sm' : size}
      onClick={handleCopy}
      className={cn(copied && 'text-emerald-500 border-emerald-500/40', className)}
      aria-label={copied ? 'Copied to clipboard' : `Copy ${label ?? 'value'}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </Button>
  )
}
