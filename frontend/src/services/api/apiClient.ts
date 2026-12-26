/**
 * Shared HTTP client for Spring Boot backend integration.
 * Enabled only when `VITE_USE_API === 'true'` outside test runs; otherwise the app runs on Mock*Services.
 */

const TOKEN_STORAGE_KEY = 'atheris-reg-access-token'
const REFRESH_STORAGE_KEY = 'atheris-reg-refresh-token'

/** Fired on `window` when the refresh token is missing, expired or revoked; the session store ends the session. */
export const SESSION_EXPIRED_EVENT = 'atheris-reg:session-expired'

/** Auth endpoints that must never trigger a refresh-and-retry (credentials are the request itself). */
const NO_REFRESH_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/portal-login',
  '/api/v1/auth/refresh',
  '/api/v1/auth/password-reset/request',
  '/api/v1/auth/password-reset/confirm',
]

export interface ClientEnvShape {
  MODE?: string
  DEV?: boolean
  VITE_USE_API?: string
}

export function resolveUseLiveApi(env: ClientEnvShape): boolean {
  return env.MODE !== 'test' && env.VITE_USE_API === 'true'
}

export function resolveDemoAuthEnabled(env: ClientEnvShape): boolean {
  return !resolveUseLiveApi(env) || Boolean(env.DEV)
}

export const USE_LIVE_API = resolveUseLiveApi(import.meta.env)
export const DEMO_AUTH_ENABLED = resolveDemoAuthEnabled(import.meta.env)
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:8080'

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

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(REFRESH_STORAGE_KEY, token)
    else localStorage.removeItem(REFRESH_STORAGE_KEY)
  } catch {
    // ignore storage errors in restricted contexts
  }
}

/** Stores the tokens from a backend SessionResponse. Restricted sessions carry no refresh token. */
export function storeSessionTokens(session: { accessToken: string; refreshToken?: string | null }): void {
  setAccessToken(session.accessToken)
  setRefreshToken(session.refreshToken ?? null)
}

export function clearSessionTokens(): void {
  setAccessToken(null)
  setRefreshToken(null)
}

let refreshInFlight: Promise<boolean> | null = null

/**
 * Exchanges the stored refresh token for a new access + refresh pair (the backend rotates it).
 * Concurrent callers share one request, because a rotated refresh token presented twice revokes
 * the whole session family. Resolves false (and clears tokens) when the session cannot be renewed.
 */
export function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight
  const refreshToken = getRefreshToken()
  if (!refreshToken) return Promise.resolve(false)

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!res.ok) {
        clearSessionTokens()
        return false
      }
      storeSessionTokens((await res.json()) as { accessToken: string; refreshToken?: string | null })
      return true
    } catch {
      // Network failure: keep the tokens so a later request can retry the refresh.
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

function notifySessionExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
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

export class ApiNetworkError extends Error {
  readonly code = 'NETWORK_ERROR'

  constructor(message = 'Unable to reach the server. Check your connection and try again.', cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined)
    this.name = 'ApiNetworkError'
  }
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
  let res = await send(path, init)

  // Access tokens are short-lived (15 min): on 401, renew once with the refresh token and retry.
  if (res.status === 401 && !NO_REFRESH_PATHS.includes(path) && !new Headers(init.headers).has('Authorization')) {
    if (getRefreshToken()) {
      if (await refreshAccessToken()) {
        res = await send(path, init)
      } else if (!getRefreshToken()) {
        notifySessionExpired()
      }
    } else if (getAccessToken()) {
      clearSessionTokens()
      notifySessionExpired()
    }
  }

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

async function send(path: string, init: RequestInit): Promise<Response> {
  const token = getAccessToken()
  const headers = new Headers(init.headers)
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  if (!headers.has('Content-Type') && init.body && !isFormData) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new ApiNetworkError(undefined, err)
  }
}

export function createApiService<T extends object>(fallback: T, overrides: Partial<T>): T {
  return new Proxy(fallback, {
    get(target, prop, receiver) {
      if (Object.prototype.hasOwnProperty.call(overrides, prop)) {
        return overrides[prop as keyof T]
      }
      const val = Reflect.get(target, prop, receiver)
      return typeof val === 'function' ? val.bind(target) : val
    },
  })
}
