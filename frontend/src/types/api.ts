// TypeScript interfaces matching the exact Spring Boot backend DTOs and Entities

export interface Plan {
  id: number
  name: string
  requestsPerMinute: number
  dailyQuota: number
}

export interface CreatePlanRequest {
  name: string
  requestsPerMinute: number
  dailyQuota: number
}

export interface Client {
  id: number
  name: string
  email: string
  status: string
  createdAt: string
  plan: Plan | null
}

export interface CreateClientRequest {
  name: string
  email: string
}

export interface ApiKeyInfo {
  keyId: number
  keyPrefix: string
  status: string
  createdAt: string
  expiresAt: string
}

export interface ApiKeyCreatedResponse {
  keyId: number
  clientId: number
  apiKey: string
  keyPrefix: string
  expiresAt: string
  warning: string
}

export interface HealthResponse {
  status: string
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface PlaygroundRequest {
  method: HttpMethod
  endpoint: string
  apiKey: string
  body?: string
}

export interface PlaygroundResponse {
  status: number
  statusText: string
  durationMs: number
  headers: Record<string, string>
  body: unknown
  rawBody: string
  rateLimit: {
    limit: string | null
    remaining: string | null
    retryAfter: string | null
  }
  timestamp: string
}

export interface ActivityEntry {
  id: string
  method: HttpMethod
  endpoint: string
  status: number
  durationMs: number
  remaining: string | null
  limit: string | null
  retryAfter: string | null
  keyPrefix: string
  timestamp: string
}
