import React, { useCallback, useEffect, useState } from 'react'
import { Plus, RefreshCw, Layers, Gauge, Info, UserCheck } from 'lucide-react'
import { assignPlanToClient, createPlan, getClients, getPlans } from '@/services/api'
import type { Client, Plan } from '@/types/api'
import { extractErrorMessage } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { FeedbackBanner } from '@/components/shared/FeedbackBanner'

export function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Create plan modal
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [rpm, setRpm] = useState('10')
  const [dailyQuota, setDailyQuota] = useState('1000')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Assign plan modal
  const [assignPlan, setAssignPlan] = useState<Plan | null>(null)
  const [selectedClientId, setSelectedClientId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [assignError, setAssignError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [plansData, clientsData] = await Promise.all([getPlans(), getClients()])
      setPlans(plansData)
      setClients(clientsData)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    const trimmedName = name.trim()
    const rpmNum = Number(rpm)
    const quotaNum = Number(dailyQuota)

    if (!trimmedName) {
      setCreateError('Plan name is required.')
      return
    }
    if (!Number.isInteger(rpmNum) || rpmNum < 1) {
      setCreateError('Requests per minute must be an integer >= 1.')
      return
    }
    if (!Number.isInteger(quotaNum) || quotaNum < 1) {
      setCreateError('Daily quota must be an integer >= 1.')
      return
    }

    setCreating(true)
    try {
      const created = await createPlan({
        name: trimmedName,
        requestsPerMinute: rpmNum,
        dailyQuota: quotaNum,
      })
      setPlans((prev) => [...prev, created])
      setShowCreate(false)
      setName('')
      setRpm('10')
      setDailyQuota('1000')
      setSuccess(`Created plan "${created.name}" (${created.requestsPerMinute} req/min).`)
    } catch (err) {
      setCreateError(extractErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assignPlan || !selectedClientId) return
    setAssigning(true)
    setAssignError(null)
    try {
      const updated = await assignPlanToClient(Number(selectedClientId), assignPlan.id)
      setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setAssignPlan(null)
      setSelectedClientId('')
      setSuccess(`Assigned "${assignPlan.name}" plan to client "${updated.name}".`)
    } catch (err) {
      setAssignError(extractErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  const clientCountByPlan = (planId: number) =>
    clients.filter((c) => c.plan?.id === planId).length

  return (
    <div className="space-y-4">
      {error && (
        <FeedbackBanner variant="error" title="Failed to load plans" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <FeedbackBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      <div className="flex items-start gap-2.5 rounded-md border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-700 dark:text-sky-300">
        <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Enforcement note:</strong> The gateway actively enforces{' '}
          <code className="font-mono">requestsPerMinute</code> using a Redis fixed-window counter.{' '}
          <code className="font-mono">dailyQuota</code> is stored in PostgreSQL by the backend but is not yet enforced at the gateway.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {plans.length} subscription plan{plans.length === 1 ? '' : 's'} configured
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => { setCreateError(null); setShowCreate(true) }}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create Plan
          </Button>
        </div>
      </div>

      {/* Plan Cards */}
      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-xs text-muted-foreground">
            Loading subscription plans from backend (:8080)...
          </CardContent>
        </Card>
      ) : plans.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <Layers className="h-8 w-8 text-muted-foreground mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No subscription plans yet</p>
            <p className="text-xs text-muted-foreground">
              Create a plan (e.g. Free = 5 or 10 req/min) to demonstrate Redis rate limiting.
            </p>
            <Button size="sm" className="mt-2" onClick={() => setShowCreate(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create First Plan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const count = clientCountByPlan(plan.id)
            return (
              <Card key={plan.id} className="flex flex-col">
                <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{plan.name}</CardTitle>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        #{plan.id}
                      </Badge>
                    </div>
                    <CardDescription>
                      {count} client{count === 1 ? '' : 's'} assigned
                    </CardDescription>
                  </div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-muted/50 text-accent">
                    <Gauge className="h-4 w-4" aria-hidden="true" />
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between gap-4 pt-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-md border border-border/80 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Rate Limit
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-foreground">
                        {plan.requestsPerMinute}
                      </p>
                      <p className="text-[10px] text-muted-foreground">requests / minute</p>
                    </div>
                    <div className="rounded-md border border-border/80 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Daily Quota
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-foreground">
                        {plan.dailyQuota.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-amber-600 dark:text-amber-400">stored only</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={clients.length === 0}
                    onClick={() => {
                      setAssignPlan(plan)
                      setAssignError(null)
                      setSelectedClientId('')
                    }}
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Assign to Client
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Plan Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Subscription Plan"
        description="Adds a new rate-limit tier via POST /admin/plans"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          {createError && <FeedbackBanner variant="error" message={createError} />}
          <div className="space-y-1.5">
            <Label htmlFor="plan-name">Plan Name</Label>
            <Input
              id="plan-name"
              placeholder="e.g. Free, Starter, Pro"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-rpm">Requests / Minute</Label>
              <Input
                id="plan-rpm"
                type="number"
                min={1}
                value={rpm}
                onChange={(e) => setRpm(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-quota">Daily Quota</Label>
              <Input
                id="plan-quota"
                type="number"
                min={1}
                value={dailyQuota}
                onChange={(e) => setDailyQuota(e.target.value)}
              />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Tip for live demo: create a plan with <strong className="text-foreground">5 req/min</strong> so you can quickly trigger HTTP 429 in the API Playground.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Plan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Plan Modal */}
      <Modal
        open={!!assignPlan}
        onClose={() => setAssignPlan(null)}
        title={assignPlan ? `Assign "${assignPlan.name}" Plan` : 'Assign Plan'}
        description="Updates client plan via PUT /admin/clients/{id}/plan/{planId}"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {assignError && <FeedbackBanner variant="error" message={assignError} />}
          <div className="space-y-1.5">
            <Label htmlFor="assign-client">Select Client</Label>
            <Select
              id="assign-client"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
            >
              <option value="">Choose a client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} — {c.name} ({c.email}){c.plan ? ` [current: ${c.plan.name}]` : ' [no plan]'}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignPlan(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!selectedClientId || assigning}>
              {assigning ? 'Assigning...' : 'Assign Plan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
