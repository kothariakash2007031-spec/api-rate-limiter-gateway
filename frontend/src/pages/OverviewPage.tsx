import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  KeyRound,
  Layers,
  Activity,
  RefreshCw,
  ArrowRight,
  Server,
  Shield,
  Database,
  Terminal,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import {
  checkBackendHealth,
  checkGatewayHealth,
  getClientApiKeys,
  getClients,
  getPlans,
} from '@/services/api'
import type { Client, Plan } from '@/types/api'
import { useDemoState } from '@/context/DemoStateContext'
import { cn, extractErrorMessage, formatRelativeTime } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusDot } from '@/components/shared/StatusDot'
import { FeedbackBanner } from '@/components/shared/FeedbackBanner'

function formatBucketLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function OverviewPage() {
  const { activity, redisObservedActive } = useDemoState()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [clients, setClients] = useState<Client[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [activeKeyCount, setActiveKeyCount] = useState<number>(0)
  const [backendStatus, setBackendStatus] = useState<{ online: boolean; status: string; latencyMs: number } | null>(null)
  const [gatewayStatus, setGatewayStatus] = useState<{ online: boolean; statusCode: number | null; latencyMs: number } | null>(null)
  const [chartTab, setChartTab] = useState<'traffic' | 'plans'>('traffic')

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [bHealth, gHealth] = await Promise.all([
        checkBackendHealth(),
        checkGatewayHealth(),
      ])
      setBackendStatus(bHealth)
      setGatewayStatus(gHealth)

      if (bHealth.online) {
        const [clientsData, plansData] = await Promise.all([getClients(), getPlans()])
        setClients(clientsData)
        setPlans(plansData)

        // Aggregate active keys across existing clients using GET /admin/clients/{id}/keys
        const keyLists = await Promise.all(
          clientsData.map((c) => getClientApiKeys(c.id).catch(() => []))
        )
        const activeKeys = keyLists
          .flat()
          .filter((k) => k.status === 'ACTIVE').length
        setActiveKeyCount(activeKeys)
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  // Auto-switch to live traffic chart if user has sent Playground requests,
  // or show live plan distribution when no requests have been sent yet.
  useEffect(() => {
    if (activity.length === 0 && (plans.length > 0 || clients.length > 0)) {
      setChartTab('plans')
    } else if (activity.length > 0) {
      setChartTab('traffic')
    }
  }, [activity.length, plans.length, clients.length])

  // Build real-time traffic buckets directly from live Playground activity (chronological order).
  const liveTrafficSeries = useMemo(() => {
    if (activity.length === 0) return []
    const ordered = [...activity].reverse()
    const map = new Map<string, { time: string; allowed: number; blocked: number; unauthorized: number }>()

    for (const entry of ordered) {
      // Group by 10-second windows so bursts and sequential tests render clearly
      const d = new Date(entry.timestamp)
      const bucketSec = Math.floor(d.getSeconds() / 10) * 10
      d.setSeconds(bucketSec, 0)
      const key = d.toISOString()
      const current = map.get(key) ?? {
        time: formatBucketLabel(key),
        allowed: 0,
        blocked: 0,
        unauthorized: 0,
      }
      if (entry.status >= 200 && entry.status < 300) {
        current.allowed += 1
      } else if (entry.status === 429) {
        current.blocked += 1
      } else if (entry.status === 401) {
        current.unauthorized += 1
      }
      map.set(key, current)
    }

    return Array.from(map.values()).slice(-12)
  }, [activity])

  // Build real plan distribution chart directly from GET /admin/plans & GET /admin/clients
  const planDistributionSeries = useMemo(() => {
    const rows = plans.map((plan) => ({
      name: plan.name,
      clients: clients.filter((c) => c.plan?.id === plan.id).length,
      rpmLimit: plan.requestsPerMinute,
    }))
    const unassigned = clients.filter((c) => !c.plan).length
    if (unassigned > 0) {
      rows.push({ name: 'Unassigned', clients: unassigned, rpmLimit: 0 })
    }
    return rows
  }, [plans, clients])

  const blockedCount = activity.filter((a) => a.status === 429).length
  const allowedCount = activity.filter((a) => a.status >= 200 && a.status < 300).length
  const unauthorizedCount = activity.filter((a) => a.status === 401).length

  return (
    <div className="space-y-4">
      {error && (
        <FeedbackBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            THROTTLEX Control Plane
          </h2>
          <p className="text-xs text-muted-foreground">
            Live connectivity and inventory from Spring Boot (:8080) &amp; Spring Cloud Gateway (:9090)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadOverview} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Status
          </Button>
          <Link to="/playground">
            <Button size="sm">
              Open Playground
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Registered Clients</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-foreground">
                {loading ? '—' : clients.length}
              </p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                Live · /admin/clients
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted/40 text-accent">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Active API Keys</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-foreground">
                {loading ? '—' : activeKeyCount}
              </p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                Live · aggregated per client
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted/40 text-accent">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Subscription Plans</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-foreground">
                {loading ? '—' : plans.length}
              </p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                Live · /admin/plans
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted/40 text-accent">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Session Gateway Hits</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-foreground">
                {activity.length}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {allowedCount} ok · {unauthorizedCount} 401 · {blockedCount} 429
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted/40 text-accent">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Infrastructure Status Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Server className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">Management Backend</p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  http://localhost:8080/health
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <Badge variant={backendStatus?.online ? 'success' : 'destructive'}>
                <StatusDot status={backendStatus?.online ? 'online' : 'offline'} />
                {backendStatus ? (backendStatus.online ? 'UP' : 'OFFLINE') : 'CHECKING'}
              </Badge>
              {backendStatus && (
                <p className="text-[10px] font-mono text-muted-foreground mt-1">
                  {backendStatus.latencyMs}ms
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Shield className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">API Gateway</p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  http://localhost:9090/api/**
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <Badge variant={gatewayStatus?.online ? 'success' : 'destructive'}>
                <StatusDot status={gatewayStatus?.online ? 'online' : 'offline'} />
                {gatewayStatus ? (gatewayStatus.online ? 'UP' : 'OFFLINE') : 'CHECKING'}
              </Badge>
              {gatewayStatus && (
                <p className="text-[10px] font-mono text-muted-foreground mt-1">
                  {gatewayStatus.online ? `HTTP ${gatewayStatus.statusCode} · ` : ''}
                  {gatewayStatus.latencyMs}ms
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Database className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">Redis Rate Limiter</p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  No health endpoint exposed
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <Badge variant={redisObservedActive ? 'success' : 'warning'}>
                <StatusDot status={redisObservedActive ? 'online' : 'warning'} />
                {redisObservedActive ? 'ACTIVE' : 'UNPROBED'}
              </Badge>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">
                {redisObservedActive ? 'Via X-RateLimit' : 'Test in Playground'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Analytics Chart + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-7">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle>
                  {chartTab === 'traffic' ? 'Live Gateway Traffic' : 'Clients & Limits by Plan'}
                </CardTitle>
                <Badge variant="success" className="font-mono text-[10px]">
                  LIVE DATA
                </Badge>
              </div>
              <CardDescription>
                {chartTab === 'traffic'
                  ? 'Real-time HTTP 200 / 401 / 429 responses captured from API Playground requests (10s buckets)'
                  : 'Actual subscription plans and assigned client counts from /admin/plans & /admin/clients'}
              </CardDescription>
            </div>
            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setChartTab('traffic')}
                className={cn(
                  'rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  chartTab === 'traffic'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Traffic ({activity.length})
              </button>
              <button
                type="button"
                onClick={() => setChartTab('plans')}
                className={cn(
                  'rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  chartTab === 'plans'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Plans ({plans.length})
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {chartTab === 'traffic' ? (
              liveTrafficSeries.length === 0 ? (
                <div className="h-[260px] flex flex-col items-center justify-center rounded-md border border-dashed border-border text-center px-4 space-y-2">
                  <Terminal className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                  <p className="text-xs font-medium text-foreground">No live gateway requests yet</p>
                  <p className="text-[11px] text-muted-foreground max-w-sm">
                    Send requests in the API Playground to watch allowed (200), unauthorized (401), and rate-limited (429) traffic plot here in real time.
                  </p>
                  <Link to="/playground">
                    <Button size="sm" variant="outline" className="mt-1">
                      Open API Playground
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={liveTrafficSeries} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="time"
                        tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card)',
                          border: '1px solid var(--border)',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: 'var(--foreground)',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="allowed" name="Allowed (200)" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="unauthorized" name="Unauthorized (401)" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="blocked" name="Blocked (429)" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )
            ) : planDistributionSeries.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center rounded-md border border-dashed border-border text-center px-4 space-y-2">
                <Layers className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                <p className="text-xs font-medium text-foreground">No subscription plans yet</p>
                <p className="text-[11px] text-muted-foreground max-w-sm">
                  Create a subscription plan and register clients to visualize live plan distribution and rate limits here.
                </p>
                <Link to="/plans">
                  <Button size="sm" variant="outline" className="mt-1">
                    Create Subscription Plan
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={planDistributionSeries} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: 'var(--foreground)',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="clients" name="Assigned Clients" fill="#22c55e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="rpmLimit" name="Req / Min Limit" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5 flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent API Activity</CardTitle>
              <CardDescription className="mt-1">
                Live requests sent from the Playground this session
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[10px]">
              {activity.length} events
            </Badge>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            {activity.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Activity className="h-7 w-7 text-muted-foreground mx-auto" aria-hidden="true" />
                <p className="text-xs font-medium text-foreground">No live traffic yet</p>
                <p className="text-[11px] text-muted-foreground">
                  Send requests in the API Playground to populate live gateway telemetry here.
                </p>
                <Link to="/playground">
                  <Button variant="outline" size="sm" className="mt-2">
                    Launch Playground
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border/70 max-h-[305px] overflow-y-auto">
                {activity.slice(0, 10).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-muted/30"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-semibold text-foreground">{item.method}</span>
                        <span className="text-muted-foreground truncate">{item.endpoint}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                        key:{item.keyPrefix} · {item.durationMs}ms · {formatRelativeTime(item.timestamp)}
                      </p>
                    </div>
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
                      className="font-mono"
                    >
                      {item.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
