import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (diffSec < 5) return 'just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  return `${diffHr}h ago`
}

export function extractErrorMessage(err: unknown): string {
  if (typeof err === 'string') return err
  if (err && typeof err === 'object') {
    const maybeAxios = err as {
      response?: { status?: number; statusText?: string; data?: unknown }
      message?: string
      code?: string
    }
    if (maybeAxios.code === 'ERR_NETWORK' || maybeAxios.message === 'Network Error') {
      return 'Network error: could not reach service. Make sure backend (:8080) and gateway (:9090) are running.'
    }
    const data = maybeAxios.response?.data
    if (data && typeof data === 'object') {
      const obj = data as { error?: string; message?: string; detail?: string }
      if (obj.error) return obj.error
      if (obj.message) return obj.message
      if (obj.detail) return obj.detail
    }
    if (typeof data === 'string' && data.trim().length > 0 && data.length < 240) {
      return data
    }
    if (maybeAxios.response?.status) {
      const status = maybeAxios.response.status
      if (status === 409) return 'Resource conflict (409): duplicate name or email.'
      if (status === 404) return 'Requested resource was not found (404).'
      if (status === 400) return 'Validation failed (400): please check your input fields.'
      return `Request failed with HTTP ${status} ${maybeAxios.response.statusText ?? ''}`.trim()
    }
    if (maybeAxios.message) return maybeAxios.message
  }
  return 'An unexpected error occurred.'
}
