import React, { useEffect, useState } from 'react'
import {
  Send,
  Zap,
  ShieldCheck,
  ShieldX,
  AlertOctagon,
  Clock,
  Trash2,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react'
import { sendGatewayRequest } from '@/services/api'
import type { HttpMethod, PlaygroundResponse } from '@/types/api'
import { useDemoState } from '@/context/DemoStateContext'
import { cn, extractErrorMessage } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { FeedbackBanner } from '@/components/shared/FeedbackBanner'
import { CopyButton } from '@/components/shared/CopyButton'

const PRESET_ENDPOINTS = ['/api/users', '/api/products']

export function PlaygroundPage() {
  const { lastGeneratedKey, activity, addActivity, clearActivity, markRedisObserved } = useDemoState()

  const [method, setMethod] = useState<HttpMethod>('GET')
  const [endpoint, setEndpoint] = useState('/api/users')
  const [apiKey, setApiKey] = useState(() => lastGeneratedKey?.apiKey ?? '')
  const [showKey, setShowKey] = useState(false)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [response, setResponse] = useState<PlaygroundResponse | null>(null)
  const [activeTab, setActiveTab] = useState<'body' | 'headers'>('body')

  useEffect(() => {
    if (!apiKey && lastGeneratedKey?.apiKey) {
      setApiKey(lastGeneratedKey.apiKey)
    }
  }, [lastGeneratedKey, apiKey])

  const executeSingle = async (): Promise<PlaygroundResponse | null> => {
    setError(null)
    try {
      const res = await sendGatewayRequest({ method, endpoint, apiKey, body })
      setResponse(res)
      if (res.rateLimit.limit !== null) {
        markRedisObserved()
      }
      addActivity({
        method,
        endpoint: endpoint.startsWith('/') ? endpoint : `/${endpoint}`,
        status: res.status,
        durationMs: res.durationMs,
        limit: res.rateLimit.limit,
        remaining: res.rateLimit.remaining,
        retryAfter: res.rateLimit.retryAfter,
        keyPrefix: apiKey.trim() ? apiKey.trim().slice(0, 10) : 'none',
        timestamp: res.timestamp,
      })
      return res
    } catch (err) {
      setError(extractErrorMessage(err))
      return null
    }
  }

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!endpoint.trim()) {
      setError('Endpoint path is required (e.g. /api/users).')
      return
    }
    setSending(true)
    await executeSingle()
    setSending(false)
  }

  const handleBurst = async (count: number) => {
    if (!endpoint.trim()) return
    setSending(true)
    setError(null)
    for (let i = 0; i < count; i++) {
      const res = await executeSingle()
      if (!res) break
    }
    setSending(false)
  }

  const statusMeta = response
    ? response.status >= 200 && response.status < 300
      ? {
          variant: 'success' as const,
          label: `${response.status} ${response.statusText}`,
          icon: ShieldCheck,
          banner: 'Request permitted by gateway and forwarded to backend.',
          border: 'border-accent/40',
        }
      : response.status === 401
        ? {
            variant: 'warning' as const,
            label: `${response.status} ${response.statusText}`,
            icon: ShieldX,
            banner: 'Unauthorized: Missing, invalid, expired, or revoked API key.',
            border: 'border-warning/40',
          }
        : response.status === 429
          ? {
              variant: 'destructive' as const,
              label: `${response.status} ${response.statusText}`,
              icon: AlertOctagon,
              banner: `Rate limit exceeded! Redis counter blocked this request.${
                response.rateLimit.retryAfter
                  ? ` Retry after ${response.rateLimit.retryAfter}s.`
                  : ''
              }`,
              border: 'border-destructive/50',
            }
          : {
              variant: 'info' as const,
              label: `${response.status} ${response.statusText}`,
              icon: Clock,
              banner: `Gateway responded with HTTP ${response.status}.`,
              border: 'border-border',
            }
    : null

  const limitNum = response?.rateLimit.limit ? Number(response.rateLimit.limit) : null
  const remainingNum = response?.rateLimit.remaining ? Number(response.rateLimit.remaining) : null
  const remainingPct =
    limitNum && limitNum > 0 && remainingNum !== null
      ? Math.max(0, Math.min(100, (remainingNum / limitNum) * 100))
      : null

  return (
    <div className="space-y-4">
      {error && (
        <FeedbackBanner variant="error" title="Gateway Request Failed" message={error} onDismiss={() => setError(null)} />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Request Builder */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Request Builder</span>
              <Badge variant="outline" className="font-mono text-[10px]">
                Target: :9090
              </Badge>
            </CardTitle>
            <CardDescription>
              Sends live HTTP requests through the Spring Cloud Gateway rate limiter.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSend} className="space-y-4">
              {/* Method & Endpoint */}
              <div className="space-y-1.5">
                <Label htmlFor="pg-endpoint">Method &amp; Protected Endpoint</Label>
                <div className="flex gap-2">
                  <Select
                    aria-label="HTTP method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as HttpMethod)}
                    className="w-28 shrink-0 font-mono font-semibold"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="DELETE">DELETE</option>
                  </Select>
                  <Input
                    id="pg-endpoint"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="/api/users"
                    className="font-mono"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-muted-foreground">Presets:</span>
                  {PRESET_ENDPOINTS.map((ep) => (
                    <button
                      key={ep}
                      type="button"
                      onClick={() => {
                        setMethod('GET')
                        setEndpoint(ep)
                      }}
                      className={cn(
                        'rounded border px-2 py-0.5 text-[11px] font-mono transition-colors cursor-pointer',
                        endpoint === ep
                          ? 'border-accent/50 bg-accent/15 text-emerald-700 dark:text-emerald-400'
                          : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {ep}
                    </button>
                  ))}
                </div>
              </div>

              {/* API Key */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pg-apikey" className="flex items-center gap-1.5">
                    <KeyRound className="h-3 w-3 text-accent" aria-hidden="true" />
                    X-API-Key Header
                  </Label>
                  {lastGeneratedKey && (
                    <button
                      type="button"
                      onClick={() => setApiKey(lastGeneratedKey.apiKey)}
                      className="text-[10px] font-mono text-accent hover:underline cursor-pointer"
                    >
                      Use latest ({lastGeneratedKey.keyPrefix}•••)
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="pg-apikey"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="rl_..."
                    className="font-mono pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Leave blank to test HTTP 401 <code className="font-mono">Missing API key</code>.
                </p>
              </div>

              {/* Body */}
              <div className="space-y-1.5">
                <Label htmlFor="pg-body">Request Body (JSON)</Label>
                <Textarea
                  id="pg-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  disabled={method === 'GET' || method === 'DELETE'}
                  placeholder={
                    method === 'GET' || method === 'DELETE'
                      ? 'Body disabled for GET / DELETE requests'
                      : '{\n  "key": "value"\n}'
                  }
                  className="text-xs min-h-[110px]"
                />
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" disabled={sending} className="flex-1 min-w-[140px]">
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {sending ? 'Sending...' : 'Send Request'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={sending}
                  onClick={() => handleBurst(5)}
                  title="Send 5 sequential requests to demonstrate rate-limit countdown and HTTP 429"
                >
                  <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  Send 5× Burst
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Response Inspector */}
        <div className="xl:col-span-7 space-y-4">
          {/* Rate Limit Meter */}
          <Card className={cn('transition-colors', statusMeta?.border)}>
            <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle>Live Rate-Limit Telemetry</CardTitle>
                <CardDescription>
                  Parsed directly from gateway response headers
                </CardDescription>
              </div>
              {statusMeta && (
                <Badge variant={statusMeta.variant} className="font-mono text-xs px-2.5 py-1">
                  <statusMeta.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {statusMeta.label}
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-mono text-muted-foreground">X-RateLimit-Limit</p>
                  <p className="mt-1 text-xl font-bold font-mono tabular-nums text-foreground">
                    {response?.rateLimit.limit ?? '—'}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-mono text-muted-foreground">X-RateLimit-Remaining</p>
                  <p
                    className={cn(
                      'mt-1 text-xl font-bold font-mono tabular-nums',
                      response?.rateLimit.remaining === '0'
                        ? 'text-destructive'
                        : response?.rateLimit.remaining !== null && response?.rateLimit.remaining !== undefined
                          ? 'text-accent'
                          : 'text-foreground'
                    )}
                  >
                    {response?.rateLimit.remaining ?? '—'}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-mono text-muted-foreground">Retry-After</p>
                  <p
                    className={cn(
                      'mt-1 text-xl font-bold font-mono tabular-nums',
                      response?.rateLimit.retryAfter ? 'text-amber-500' : 'text-foreground'
                    )}
                  >
                    {response?.rateLimit.retryAfter ? `${response.rateLimit.retryAfter}s` : '—'}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-mono text-muted-foreground">Duration</p>
                  <p className="mt-1 text-xl font-bold font-mono tabular-nums text-foreground">
                    {response ? `${response.durationMs}ms` : '—'}
                  </p>
                </div>
              </div>

              {remainingPct !== null && (
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        remainingPct === 0
                          ? 'bg-destructive'
                          : remainingPct <= 30
                            ? 'bg-amber-500'
                            : 'bg-accent'
                      )}
                      style={{ width: `${remainingPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                    <span>Remaining quota in current 60s window</span>
                    <span>
                      {remainingNum} / {limitNum}
                    </span>
                  </div>
                </div>
              )}

              {statusMeta && (
                <FeedbackBanner
                  variant={
                    response!.status >= 200 && response!.status < 300
                      ? 'success'
                      : response!.status === 401
                        ? 'warning'
                        : response!.status === 429
                          ? 'error'
                          : 'info'
                  }
                  message={statusMeta.banner}
                />
              )}
            </CardContent>
          </Card>

          {/* Response Viewer */}
          <Card>
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('body')}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    activeTab === 'body'
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Response Body
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('headers')}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    activeTab === 'headers'
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Headers ({response ? Object.keys(response.headers).length : 0})
                </button>
              </div>
              {response && activeTab === 'body' && (
                <CopyButton value={response.rawBody} label="Copy JSON" variant="ghost" />
              )}
            </div>
            <CardContent className="p-0">
              {!response ? (
                <div className="p-10 text-center space-y-1">
                  <p className="text-sm font-medium text-foreground">Ready to send</p>
                  <p className="text-xs text-muted-foreground">
                    Click <strong>Send Request</strong> to hit the live gateway on port 9090.
                  </p>
                </div>
              ) : activeTab === 'body' ? (
                <pre className="max-h-[300px] overflow-auto p-4 text-xs font-mono leading-relaxed text-foreground bg-muted/20">
                  {response.rawBody || '(empty response body)'}
                </pre>
              ) : (
                <div className="max-h-[300px] overflow-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <tbody className="divide-y divide-border/60">
                      {Object.entries(response.headers).map(([k, v]) => {
                        const isRateHeader =
                          k === 'x-ratelimit-limit' ||
                          k === 'x-ratelimit-remaining' ||
                          k === 'retry-after'
                        return (
                          <tr
                            key={k}
                            className={isRateHeader ? 'bg-accent/10' : undefined}
                          >
                            <td className="py-2 px-4 font-semibold text-foreground whitespace-nowrap">
                              {k}
                            </td>
                            <td className="py-2 px-4 text-muted-foreground break-all">{v}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Live Session Request Log */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Session Request History</CardTitle>
            <CardDescription className="mt-1">
              Live log of requests executed in this browser session ({activity.length} recorded)
            </CardDescription>
          </div>
          {activity.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearActivity}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {activity.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No requests sent yet in this session.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[260px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                    <th className="py-2 px-4 font-medium">Method</th>
                    <th className="py-2 px-4 font-medium">Endpoint</th>
                    <th className="py-2 px-4 font-medium">Status</th>
                    <th className="py-2 px-4 font-medium">Remaining</th>
                    <th className="py-2 px-4 font-medium">Retry-After</th>
                    <th className="py-2 px-4 font-medium">Duration</th>
                    <th className="py-2 px-4 font-medium">Key Prefix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono">
                  {activity.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="py-2 px-4 font-semibold">{item.method}</td>
                      <td className="py-2 px-4">{item.endpoint}</td>
                      <td className="py-2 px-4">
                        <Badge
                          variant={
                            item.status >= 200 && item.status < 300
                              ? 'success'
                              : item.status === 401
                                ? 'warning'
                                : item.status === 429
                                  ? 'destructive'
                                  : 'info'
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="py-2 px-4 tabular-nums">
                        {item.remaining !== null && item.limit !== null
                          ? `${item.remaining} / ${item.limit}`
                          : '—'}
                      </td>
                      <td className="py-2 px-4 tabular-nums">
                        {item.retryAfter ? `${item.retryAfter}s` : '—'}
                      </td>
                      <td className="py-2 px-4 tabular-nums text-muted-foreground">
                        {item.durationMs}ms
                      </td>
                      <td className="py-2 px-4 text-muted-foreground">{item.keyPrefix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
