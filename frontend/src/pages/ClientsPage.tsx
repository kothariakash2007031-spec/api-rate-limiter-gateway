import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  RefreshCw,
  Search,
  KeyRound,
  Eye,
  Layers,
  Terminal,
  Mail,
  Calendar,
} from 'lucide-react'
import {
  assignPlanToClient,
  createApiKey,
  createClient,
  getClientApiKeys,
  getClients,
  getPlans,
} from '@/services/api'
import type { ApiKeyCreatedResponse, ApiKeyInfo, Client, Plan } from '@/types/api'
import { useDemoState } from '@/context/DemoStateContext'
import { extractErrorMessage, formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { FeedbackBanner } from '@/components/shared/FeedbackBanner'
import { CopyButton } from '@/components/shared/CopyButton'

export function ClientsPage() {
  const navigate = useNavigate()
  const { setLastGeneratedKey } = useDemoState()

  const [clients, setClients] = useState<Client[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  // Register client modal
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Client detail modal
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [selectedKeys, setSelectedKeys] = useState<ApiKeyInfo[]>([])
  const [loadingKeys, setLoadingKeys] = useState(false)
  const [planChoice, setPlanChoice] = useState<string>('')
  const [assigningPlan, setAssigningPlan] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [generatingKey, setGeneratingKey] = useState(false)
  const [newKeyResult, setNewKeyResult] = useState<ApiKeyCreatedResponse | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [clientsData, plansData] = await Promise.all([getClients(), getPlans()])
      setClients(clientsData)
      setPlans(plansData)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openClientDetail = async (client: Client) => {
    setSelectedClient(client)
    setPlanChoice(client.plan ? String(client.plan.id) : '')
    setDetailError(null)
    setNewKeyResult(null)
    setLoadingKeys(true)
    try {
      const keys = await getClientApiKeys(client.id)
      setSelectedKeys(keys)
    } catch (err) {
      setDetailError(extractErrorMessage(err))
      setSelectedKeys([])
    } finally {
      setLoadingKeys(false)
    }
  }

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    if (!trimmedName) {
      setCreateError('Client name is required.')
      return
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setCreateError('Please enter a valid email address.')
      return
    }

    setCreating(true)
    try {
      const created = await createClient({ name: trimmedName, email: trimmedEmail })
      setClients((prev) => [...prev, created])
      setShowCreate(false)
      setName('')
      setEmail('')
      setSuccess(`Registered client "${created.name}" (ID #${created.id}).`)
    } catch (err) {
      setCreateError(extractErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const handleAssignPlan = async () => {
    if (!selectedClient || !planChoice) return
    setAssigningPlan(true)
    setDetailError(null)
    try {
      const updated = await assignPlanToClient(selectedClient.id, Number(planChoice))
      setSelectedClient(updated)
      setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setSuccess(`Assigned "${updated.plan?.name}" plan to ${updated.name}.`)
    } catch (err) {
      setDetailError(extractErrorMessage(err))
    } finally {
      setAssigningPlan(false)
    }
  }

  const handleQuickGenerateKey = async () => {
    if (!selectedClient) return
    setGeneratingKey(true)
    setDetailError(null)
    try {
      const created = await createApiKey(selectedClient.id, 90)
      setNewKeyResult(created)
      setLastGeneratedKey({
        apiKey: created.apiKey,
        keyPrefix: created.keyPrefix,
        clientId: created.clientId,
      })
      const refreshed = await getClientApiKeys(selectedClient.id)
      setSelectedKeys(refreshed)
    } catch (err) {
      setDetailError(extractErrorMessage(err))
    } finally {
      setGeneratingKey(false)
    }
  }

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      String(c.id).includes(q) ||
      (c.plan?.name.toLowerCase().includes(q) ?? false)
    )
  })

  return (
    <div className="space-y-4">
      {error && (
        <FeedbackBanner variant="error" title="Failed to load clients" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <FeedbackBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            placeholder="Search by name, email, ID, or plan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            aria-label="Search clients"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => { setCreateError(null); setShowCreate(true) }}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Register Client
          </Button>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Registered Clients</CardTitle>
            <CardDescription className="mt-1">
              {clients.length} total client{clients.length === 1 ? '' : 's'} from <code className="font-mono text-[11px]">GET /admin/clients</code>
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono tabular-nums">
            {filtered.length} shown
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Loading clients from backend (:8080)...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-foreground">No clients found</p>
              <p className="text-xs text-muted-foreground">
                {clients.length === 0
                  ? 'Register your first client to assign a subscription plan and generate API keys.'
                  : 'No clients match your current search filter.'}
              </p>
              {clients.length === 0 && (
                <Button size="sm" className="mt-2" onClick={() => setShowCreate(true)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Register Demo Client
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                    <th className="py-2.5 px-4 font-medium">ID</th>
                    <th className="py-2.5 px-4 font-medium">Client</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Subscription Plan</th>
                    <th className="py-2.5 px-4 font-medium">Rate Limit</th>
                    <th className="py-2.5 px-4 font-medium">Created</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filtered.map((client) => (
                    <tr
                      key={client.id}
                      className="hover:bg-muted/35 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-muted-foreground tabular-nums">
                        #{client.id}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-foreground">{client.name}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">{client.email}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant={client.status === 'ACTIVE' ? 'success' : 'destructive'}>
                          {client.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4">
                        {client.plan ? (
                          <Badge variant="info" className="font-mono">
                            {client.plan.name}
                          </Badge>
                        ) : (
                          <Badge variant="warning">Unassigned</Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-muted-foreground">
                        {client.plan ? `${client.plan.requestsPerMinute} req/min` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-muted-foreground whitespace-nowrap">
                        {formatDate(client.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openClientDetail(client)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Register Client Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Register New Client"
        description="Creates a new API consumer via POST /admin/clients"
      >
        <form onSubmit={handleCreateClient} className="space-y-4">
          {createError && <FeedbackBanner variant="error" message={createError} />}
          <div className="space-y-1.5">
            <Label htmlFor="client-name">Client Name</Label>
            <Input
              id="client-name"
              placeholder="e.g. Acme Corp"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="client-email">Email Address</Label>
            <Input
              id="client-email"
              type="email"
              placeholder="e.g. dev@acme.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Registering...' : 'Register Client'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Client Detail Modal */}
      <Modal
        open={!!selectedClient}
        onClose={() => setSelectedClient(null)}
        title={selectedClient ? `${selectedClient.name} (#${selectedClient.id})` : 'Client Details'}
        description="Inspect assigned plan, update subscription, and manage API keys"
        maxWidthClass="max-w-2xl"
      >
        {selectedClient && (
          <div className="space-y-5">
            {detailError && <FeedbackBanner variant="error" message={detailError} />}

            {/* Metadata row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" aria-hidden="true" /> Email
                </span>
                <p className="text-xs font-mono text-foreground truncate">{selectedClient.email}</p>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Layers className="h-3 w-3" aria-hidden="true" /> Status
                </span>
                <Badge variant={selectedClient.status === 'ACTIVE' ? 'success' : 'destructive'}>
                  {selectedClient.status}
                </Badge>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" aria-hidden="true" /> Created
                </span>
                <p className="text-xs text-foreground">{formatDate(selectedClient.createdAt)}</p>
              </div>
            </div>

            {/* Assign Plan */}
            <div className="rounded-md border border-border p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Assigned Subscription Plan</p>
                {selectedClient.plan && (
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {selectedClient.plan.requestsPerMinute} req/min · {selectedClient.plan.dailyQuota.toLocaleString()} / day
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  value={planChoice}
                  onChange={(e) => setPlanChoice(e.target.value)}
                  aria-label="Select subscription plan"
                >
                  <option value="">Select a plan...</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.requestsPerMinute} req/min ({p.dailyQuota}/day)
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  onClick={handleAssignPlan}
                  disabled={!planChoice || assigningPlan}
                >
                  {assigningPlan ? 'Assigning...' : 'Assign Plan'}
                </Button>
              </div>
              {plans.length === 0 && (
                <p className="text-[11px] text-amber-500">
                  No plans exist yet. Create a subscription plan first before assigning one.
                </p>
              )}
            </div>

            {/* Newly Generated Key Alert */}
            {newKeyResult && (
              <div className="rounded-md border border-accent/50 bg-accent/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    New API Key Generated — Copy It Now
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedClient(null)
                      navigate('/playground')
                    }}
                  >
                    <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                    Test in Playground
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">{newKeyResult.warning}</p>
                <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-2">
                  <code className="flex-1 text-xs font-mono text-foreground break-all select-all">
                    {newKeyResult.apiKey}
                  </code>
                  <CopyButton value={newKeyResult.apiKey} label="Copy" variant="secondary" />
                </div>
              </div>
            )}

            {/* Associated API Keys */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Associated API Keys ({selectedKeys.length})
                </p>
                <Button size="sm" variant="secondary" onClick={handleQuickGenerateKey} disabled={generatingKey}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {generatingKey ? 'Generating...' : 'Generate Key'}
                </Button>
              </div>
              {loadingKeys ? (
                <p className="text-xs text-muted-foreground py-3">Loading API keys...</p>
              ) : selectedKeys.length === 0 ? (
                <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No API keys issued for this client yet.
                </div>
              ) : (
                <div className="rounded-md border border-border overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/40 border-b border-border text-muted-foreground">
                        <th className="py-2 px-3 font-medium">ID</th>
                        <th className="py-2 px-3 font-medium">Key Prefix</th>
                        <th className="py-2 px-3 font-medium">Status</th>
                        <th className="py-2 px-3 font-medium">Expires</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {selectedKeys.map((k) => (
                        <tr key={k.keyId}>
                          <td className="py-2 px-3 font-mono text-muted-foreground">#{k.keyId}</td>
                          <td className="py-2 px-3 font-mono text-foreground">{k.keyPrefix}•••</td>
                          <td className="py-2 px-3">
                            <Badge variant={k.status === 'ACTIVE' ? 'success' : 'destructive'}>
                              {k.status}
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-muted-foreground">{formatDate(k.expiresAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
