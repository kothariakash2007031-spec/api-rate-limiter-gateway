import axios from 'axios'
import type {
  ApiKeyCreatedResponse,
  ApiKeyInfo,
  Client,
  CreateClientRequest,
  CreatePlanRequest,
  HealthResponse,
  Plan,
  PlaygroundRequest,
  PlaygroundResponse,
} from '@/types/api'

// Separate Axios instances for Management Backend (:8080) and API Gateway (:9090).
// Defaults use Vite dev proxy paths (/backend and /gateway) to prevent CORS errors.
export const BACKEND_BASE_URL = import.meta.env.VITE_BACKEND_URL || '/backend'
export const GATEWAY_BASE_URL = import.meta.env.VITE_GATEWAY_URL || '/gateway'

export const backendApi = axios.create({
  baseURL: BACKEND_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const gatewayApi = axios.create({
  baseURL: GATEWAY_BASE_URL,
  timeout: 15000,
  // Accept all HTTP statuses (200, 401, 429, 404, 500) so the Playground can inspect them cleanly
  validateStatus: () => true,
})

// ---- Health & Connectivity ----

export async function checkBackendHealth(): Promise<{ online: boolean; status: string; latencyMs: number }> {
  const start = performance.now()
  try {
    const res = await backendApi.get<HealthResponse>('/health')
    const latencyMs = Math.round(performance.now() - start)
    return {
      online: res.status === 200,
      status: res.data?.status ?? 'UP',
      latencyMs,
    }
  } catch {
    return { online: false, status: 'OFFLINE', latencyMs: Math.round(performance.now() - start) }
  }
}

export async function checkGatewayHealth(): Promise<{ online: boolean; statusCode: number | null; latencyMs: number }> {
  const start = performance.now()
  try {
    // Calling a protected route without a key should return 401 from ApiKeyAuthFilter when the gateway is alive.
    const res = await gatewayApi.get('/api/users', { timeout: 6000 })
    const latencyMs = Math.round(performance.now() - start)
    const isProxyFailure =
      res.status >= 502 &&
      (typeof res.data === 'string' && res.data.trim() === '')
    return {
      online: !isProxyFailure && res.status > 0 && res.status !== 502 && res.status !== 504,
      statusCode: res.status,
      latencyMs,
    }
  } catch {
    return { online: false, statusCode: null, latencyMs: Math.round(performance.now() - start) }
  }
}

// ---- Clients (/admin/clients) ----

export async function getClients(): Promise<Client[]> {
  const res = await backendApi.get<Client[]>('/admin/clients')
  return res.data
}

export async function getClientById(id: number): Promise<Client> {
  const res = await backendApi.get<Client>(`/admin/clients/${id}`)
  return res.data
}

export async function createClient(payload: CreateClientRequest): Promise<Client> {
  const res = await backendApi.post<Client>('/admin/clients', payload)
  return res.data
}

export async function assignPlanToClient(clientId: number, planId: number): Promise<Client> {
  const res = await backendApi.put<Client>(`/admin/clients/${clientId}/plan/${planId}`)
  return res.data
}

// ---- Plans (/admin/plans) ----

export async function getPlans(): Promise<Plan[]> {
  const res = await backendApi.get<Plan[]>('/admin/plans')
  return res.data
}

export async function createPlan(payload: CreatePlanRequest): Promise<Plan> {
  const res = await backendApi.post<Plan>('/admin/plans', payload)
  return res.data
}

// ---- API Keys (/admin/clients/{id}/keys & /admin/keys/{id}) ----

export async function getClientApiKeys(clientId: number): Promise<ApiKeyInfo[]> {
  const res = await backendApi.get<ApiKeyInfo[]>(`/admin/clients/${clientId}/keys`)
  return res.data
}

export async function createApiKey(clientId: number, expiresInDays = 90): Promise<ApiKeyCreatedResponse> {
  const res = await backendApi.post<ApiKeyCreatedResponse>(
    `/admin/clients/${clientId}/keys`,
    null,
    { params: { expiresInDays } }
  )
  return res.data
}

export async function rotateApiKey(keyId: number): Promise<ApiKeyCreatedResponse> {
  const res = await backendApi.post<ApiKeyCreatedResponse>(`/admin/keys/${keyId}/rotate`)
  return res.data
}

export async function revokeApiKey(keyId: number): Promise<void> {
  await backendApi.delete(`/admin/keys/${keyId}`)
}

// ---- Gateway Playground Request ----

export async function sendGatewayRequest(req: PlaygroundRequest): Promise<PlaygroundResponse> {
  const normalizedPath = req.endpoint.startsWith('/') ? req.endpoint : `/${req.endpoint}`
  const headers: Record<string, string> = {}

  if (req.apiKey.trim()) {
    headers['X-API-Key'] = req.apiKey.trim()
  }

  let data: unknown = undefined
  if ((req.method === 'POST' || req.method === 'PUT') && req.body && req.body.trim()) {
    headers['Content-Type'] = 'application/json'
    try {
      data = JSON.parse(req.body)
    } catch {
      data = req.body
    }
  }

  const start = performance.now()
  const res = await gatewayApi.request({
    method: req.method,
    url: normalizedPath,
    headers,
    data,
  })
  const durationMs = Math.round(performance.now() - start)

  const responseHeaders: Record<string, string> = {}
  Object.entries(res.headers ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      responseHeaders[key.toLowerCase()] = String(value)
    }
  })

  const rawBody =
    typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2)

  return {
    status: res.status,
    statusText: res.statusText || defaultStatusText(res.status),
    durationMs,
    headers: responseHeaders,
    body: res.data,
    rawBody,
    rateLimit: {
      limit: responseHeaders['x-ratelimit-limit'] ?? null,
      remaining: responseHeaders['x-ratelimit-remaining'] ?? null,
      retryAfter: responseHeaders['retry-after'] ?? null,
    },
    timestamp: new Date().toISOString(),
  }
}

function defaultStatusText(code: number): string {
  const map: Record<number, string> = {
    200: 'OK',
    201: 'Created',
    204: 'No Content',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
  }
  return map[code] ?? ''
}
