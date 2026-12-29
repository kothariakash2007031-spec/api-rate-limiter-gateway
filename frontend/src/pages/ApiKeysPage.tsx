import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  KeyRound,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldOff,
  Terminal,
  ShieldAlert,
} from 'lucide-react'
import {
  createApiKey,
  getClientApiKeys,
  getClients,
  revokeApiKey,
  rotateApiKey,
} from '@/services/api'
import type { ApiKeyCreatedResponse, ApiKeyInfo, Client } from '@/types/api'
import { useDemoState } from '@/context/DemoStateContext'
import { extractErrorMessage, formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { FeedbackBanner } from '@/components/shared/FeedbackBanner'
import { CopyButton } from '@/components/shared/CopyButton'

export function ApiKeysPage() {
  const navigate = useNavigate()
  const { setLastGeneratedKey } = useDemoState()

  const [clients, setClients] = useState<Client[]>([])
  const [selectedClientId, setSelectedClientId] = useState<string>('')
  const [keys, setKeys] = useState<ApiKeyInfo[]>([])
  const [loadingClients, setLoadingClients] = useState(true)
  const [loadingKeys, setLoadingKeys] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Generate modal
  const [showGenerate, setShowGenerate] = useState(false)
  const [expiresInDays, setExpiresInDays] = useState('90')
  const [generating, setGenerating] = useState(false)

  // One-time revealed secret modal
  const [revealedKey, setRevealedKey] = useState<ApiKeyCreatedResponse | null>(null)

  // Action loading state
  const [busyKeyId, setBusyKeyId] = useState<number | null>(null)

  const loadClients = useCallback(async () => {
    setLoadingClients(true)
    setError(null)
    try {
      const data = await getClients()
      setClients(data)
      if (data.length > 0 && !selectedClientId) {
        setSelectedClientId(String(data[0].id))
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoadingClients(false)
    }
  }, [selectedClientId])

  const loadKeys = useCallback(async (clientId: number) => {
    setLoadingKeys(true)
    setError(null)
    try {
      const data = await getClientApiKeys(clientId)
      setKeys(data)
    } catch (err) {
      setError(extractErrorMessage(err))
      setKeys([])
    } finally {
      setLoadingKeys(false)
    }
  }, [])

  useEffect(() => {
    loadClients()
  }, [loadClients])

  useEffect(() => {
    if (selectedClientId) {
      loadKeys(Number(selectedClientId))
    } else {
      setKeys([])
    }
  }, [selectedClientId, loadKeys])

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClientId) return
    const days = Number(expiresInDays)
    if (!Number.isInteger(days) || days < 1) {
      setError('Expiry days must be a positive integer.')
      return
    }
    setGenerating(true)
    setError(null)
    try {
      const created = await createApiKey(Number(selectedClientId), days)
      setShowGenerate(false)
      setRevealedKey(created)
      setLastGeneratedKey({
        apiKey: created.apiKey,
        keyPrefix: created.keyPrefix,
        clientId: created.clientId,
      })
      await loadKeys(Number(selectedClientId))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setGenerating(false)
    }
  }

  const handleRotate = async (keyId: number) => {
    setBusyKeyId(keyId)
    setError(null)
    try {
      const rotated = await rotateApiKey(keyId)
      setRevealedKey(rotated)
      setLastGeneratedKey({
        apiKey: rotated.apiKey,
        keyPrefix: rotated.keyPrefix,
        clientId: rotated.clientId,
      })
      setSuccess(`Rotated key #${keyId}. The old key has been revoked.`)
      if (selectedClientId) await loadKeys(Number(selectedClientId))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setBusyKeyId(null)
    }
  }

  const handleRevoke = async (keyId: number) => {
    if (!window.confirm(`Revoke API key #${keyId}? Requests using this key will immediately receive HTTP 401.`)) {
      return
    }
    setBusyKeyId(keyId)
    setError(null)
    try {
      await revokeApiKey(keyId)
      setSuccess(`Revoked API key #${keyId}.`)
      if (selectedClientId) await loadKeys(Number(selectedClientId))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setBusyKeyId(null)
    }
  }

  const selectedClient = clients.find((c) => String(c.id) === selectedClientId)

  return (
    <div className="space-y-4">
      {error && (
        <FeedbackBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}
      {success && (
        <FeedbackBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {/* Client Picker & Actions */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 max-w-md space-y-1.5">
            <Label htmlFor="key-client-select">Select Client</Label>
            <Select
              id="key-client-select"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              disabled={loadingClients || clients.length === 0}
            >
              {clients.length === 0 ? (
                <option value="">No registered clients</option>
              ) : (
                clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} — {c.name} ({c.plan ? `${c.plan.name}: ${c.plan.requestsPerMinute} req/min` : 'No plan'})
                  </option>
                ))
              )}
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => selectedClientId && loadKeys(Number(selectedClientId))}
              disabled={!selectedClientId || loadingKeys}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingKeys ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => setShowGenerate(true)}
              disabled={!selectedClientId}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Generate API Key
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Warning if selected client has no plan */}
      {selectedClient && !selectedClient.plan && (
        <FeedbackBanner
          variant="warning"
          title="Client has no subscription plan"
          message={`"${selectedClient.name}" does not have a plan assigned yet. Assign a plan in Clients or Subscription Plans so the gateway knows its requests-per-minute limit.`}
        />
      )}

      {/* Keys Table */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>API Keys</CardTitle>
            <CardDescription className="mt-1">
              Only the SHA-256 hash is stored in PostgreSQL; lists show prefix and status only.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono tabular-nums">
            {keys.length} key{keys.length === 1 ? '' : 's'}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {loadingClients || loadingKeys ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Loading API keys...
            </div>
          ) : !selectedClientId ? (
            <div className="p-10 text-center space-y-2">
              <KeyRound className="h-8 w-8 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No client selected</p>
              <p className="text-xs text-muted-foreground">
                Register a client first to generate and manage API keys.
              </p>
            </div>
          ) : keys.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <KeyRound className="h-8 w-8 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No API keys for {selectedClient?.name}</p>
              <p className="text-xs text-muted-foreground">
                Generate a key to start sending authenticated requests through the gateway.
              </p>
              <Button size="sm" className="mt-2" onClick={() => setShowGenerate(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Generate API Key
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                    <th className="py-2.5 px-4 font-medium">Key ID</th>
                    <th className="py-2.5 px-4 font-medium">Prefix</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Created</th>
                    <th className="py-2.5 px-4 font-medium">Expires</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {keys.map((k) => {
                    const isActive = k.status === 'ACTIVE'
                    const busy = busyKeyId === k.keyId
                    return (
                      <tr key={k.keyId} className="hover:bg-muted/35 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-muted-foreground tabular-nums">
                          #{k.keyId}
                        </td>
                        <td className="py-2.5 px-4">
                          <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                            {k.keyPrefix}••••••••
                          </code>
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant={isActive ? 'success' : 'destructive'}>
                            {k.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-muted-foreground whitespace-nowrap">
                          {formatDate(k.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 text-muted-foreground whitespace-nowrap">
                          {formatDate(k.expiresAt)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!isActive || busy}
                              onClick={() => handleRotate(k.keyId)}
                              title="Rotate key (revokes old key and generates a new one)"
                            >
                              <RotateCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                              Rotate
                            </Button>
                            <Button
                              variant="destructiveOutline"
                              size="sm"
                              disabled={!isActive || busy}
                              onClick={() => handleRevoke(k.keyId)}
                              title="Revoke key permanently"
                            >
                              <ShieldOff className="h-3 w-3" aria-hidden="true" />
                              Revoke
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Generate Key Modal */}
      <Modal
        open={showGenerate}
        onClose={() => setShowGenerate(false)}
        title="Generate API Key"
        description={
          selectedClient
            ? `Issue a new rl_ key for ${selectedClient.name} via POST /admin/clients/${selectedClient.id}/keys`
            : 'Issue a new API key'
        }
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="key-expiry">Expiry (Days)</Label>
            <Input
              id="key-expiry"
              type="number"
              min={1}
              max={365}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              The backend default is 90 days. Only the SHA-256 hash is stored.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowGenerate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={generating}>
              {generating ? 'Generating...' : 'Generate Key'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-time Secret Key Reveal Modal */}
      <Modal
        open={!!revealedKey}
        onClose={() => setRevealedKey(null)}
        title="API Key Created — Save It Now"
        description="This full secret key is returned only once by the backend."
        maxWidthClass="max-w-xl"
      >
        {revealedKey && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{revealedKey.warning}</p>
            </div>

            <div className="space-y-1.5">
              <Label>Generated Secret Key</Label>
              <div className="flex items-center gap-2 rounded-md border border-accent/40 bg-background p-2.5">
                <code className="flex-1 text-xs font-mono text-foreground break-all select-all">
                  {revealedKey.apiKey}
                </code>
                <CopyButton value={revealedKey.apiKey} label="Copy" variant="secondary" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-border bg-muted/30 p-2.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Key Prefix</span>
                <p className="font-mono mt-0.5 text-foreground">{revealedKey.keyPrefix}</p>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-2.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Expires At</span>
                <p className="mt-0.5 text-foreground">{formatDate(revealedKey.expiresAt)}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRevealedKey(null)}>
                Done
              </Button>
              <Button
                onClick={() => {
                  setRevealedKey(null)
                  navigate('/playground')
                }}
              >
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                Open in API Playground
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
