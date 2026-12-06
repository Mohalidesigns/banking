import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  API_BASE_URL,
  ApiRequestError,
  SESSION_EXPIRED_EVENT,
  apiFetch,
  getAccessToken,
  getRefreshToken,
  storeSessionTokens,
} from '@/services/api/apiClient'
import { ApiAuthService } from '@/services/api/ApiAuthService'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const unauthorized = () =>
  json(401, { status: 401, error: 'Unauthorized', code: 'UNAUTHENTICATED', message: 'Authentication is required', path: '' })

describe('apiFetch refresh-token handling', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('refreshes once on 401, stores the rotated pair and retries with the new access token', async () => {
    storeSessionTokens({ accessToken: 'old-access', refreshToken: 'r1' })
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, { accessToken: 'new-access', refreshToken: 'r2' }))
      .mockResolvedValueOnce(json(200, [{ id: 'x' }]))

    await expect(apiFetch('/api/v1/examinations')).resolves.toEqual([{ id: 'x' }])

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/auth/refresh`)
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ refreshToken: 'r1' })
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe('Bearer new-access')
    expect(getAccessToken()).toBe('new-access')
    expect(getRefreshToken()).toBe('r2')
  })

  it('shares one refresh between concurrent 401s so the rotated token is never sent twice', async () => {
    storeSessionTokens({ accessToken: 'old-access', refreshToken: 'r1' })
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/api/v1/auth/refresh')) return json(200, { accessToken: 'new-access', refreshToken: 'r2' })
      const auth = new Headers(init?.headers).get('Authorization')
      return auth === 'Bearer new-access' ? json(200, { ok: true }) : unauthorized()
    })

    await Promise.all([apiFetch('/api/v1/examinations'), apiFetch('/api/v1/findings')])

    const refreshCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/api/v1/auth/refresh'))
    expect(refreshCalls).toHaveLength(1)
  })

  it('clears tokens and signals session expiry when the refresh token is rejected', async () => {
    storeSessionTokens({ accessToken: 'old-access', refreshToken: 'revoked' })
    const expired = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, expired)
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized())

    await expect(apiFetch('/api/v1/examinations')).rejects.toBeInstanceOf(ApiRequestError)

    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(expired).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired)
  })

  it('never tries to refresh for a failed sign-in', async () => {
    storeSessionTokens({ accessToken: 'a', refreshToken: 'r1' })
    fetchMock.mockResolvedValueOnce(
      json(400, { status: 400, error: 'Bad Request', code: 'BAD_REQUEST', message: 'Invalid credentials', path: '' }),
    )
    await expect(apiFetch('/api/v1/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({ status: 400 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('sign-in stores both tokens and sign-out revokes the refresh token then clears local tokens', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { accessToken: 'acc', refreshToken: 'ref', user: { id: 'u' }, jurisdictions: [] }),
    )
    const service = new ApiAuthService(false)
    await service.signIn({ email: 'a@b.gov', password: 'pw', rememberDevice: false })
    expect(getAccessToken()).toBe('acc')
    expect(getRefreshToken()).toBe('ref')

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await service.signOut()
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/api/v1/auth/logout`)
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ refreshToken: 'ref', allSessions: false })
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })
})

describe('ApiAuthService restricted sessions', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('maps the backend flags to requiredAction and stores no refresh token', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { accessToken: 'restricted', refreshToken: null, passwordChangeRequired: true, user: { id: 'u' }, jurisdictions: [] }),
    )
    const result = await new ApiAuthService(false).signIn({ email: 'a@b.gov', password: 'pw' })
    expect(result.requiredAction).toBe('change-password')
    expect(getAccessToken()).toBe('restricted')
    expect(getRefreshToken()).toBeNull()
  })

  it('turns MFA_REQUIRED into an mfa-required error and sends the code on retry', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { status: 400, error: 'Bad Request', code: 'BAD_REQUEST', message: 'MFA_REQUIRED: 6-digit authenticator app code is required', path: '' }),
    )
    const service = new ApiAuthService(false)
    await expect(service.signIn({ email: 'a@b.gov', password: 'pw' })).rejects.toMatchObject({ code: 'mfa-required' })

    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'a', refreshToken: 'r', user: { id: 'u' }, jurisdictions: [] }))
    const result = await service.signIn({ email: 'a@b.gov', password: 'pw', totpCode: ' 123456 ' })
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ totpCode: '123456' })
    expect(result.requiredAction).toBeUndefined()
  })
})
