/**
 * Shared HTTP client for Spring Boot backend integration.
 * Enabled when `VITE_USE_API === 'true'`; otherwise the app runs on Mock*Services.
 */

const TOKEN_STORAGE_KEY = 'atheris-reg-access-token'

export const USE_LIVE_API = import.meta.env.VITE_USE_API === 'true'
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:8080'

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setAccessToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token)
    else localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export interface ApiErrorPayload {
  status: number
  error: string
  code: string
  message: string
  path: string
  fieldErrors?: Record<string, string>
}

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: Record<string, string>

  constructor(payload: ApiErrorPayload) {
    super(payload.message || `API request failed (${payload.status})`)
    this.name = 'ApiRequestError'
    this.status = payload.status
    this.code = payload.code
    this.fieldErrors = payload.fieldErrors ?? {}
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken()
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  if (!res.ok) {
    let payload: ApiErrorPayload = {
      status: res.status,
      error: res.statusText,
      code: 'HTTP_ERROR',
      message: `Request failed with status ${res.status}`,
      path,
    }
    try {
      payload = (await res.json()) as ApiErrorPayload
    } catch {
      // non-JSON error body
    }
    throw new ApiRequestError(payload)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
