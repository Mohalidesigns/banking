import { describe, expect, it } from 'vitest'
import { resolveDemoAuthEnabled, resolveUseLiveApi } from '@/services/api/apiClient'
import { ApiAuthService } from '@/services/api/ApiAuthService'
import { AuthError } from '@/services/contracts/AuthService'

describe('apiClient env mode resolution', () => {
  it('defaults to mock mode unless VITE_USE_API is explicitly "true"', () => {
    expect(resolveUseLiveApi({ MODE: 'production' })).toBe(false)
    expect(resolveUseLiveApi({ MODE: 'production', VITE_USE_API: 'false' })).toBe(false)
    expect(resolveUseLiveApi({ MODE: 'production', VITE_USE_API: '1' })).toBe(false)
    expect(resolveUseLiveApi({ MODE: 'production', VITE_USE_API: 'true' })).toBe(true)
    expect(resolveUseLiveApi({ MODE: 'test', VITE_USE_API: 'true' })).toBe(false)
  })

  it('gates demo auth controls to mock or development builds only', () => {
    expect(resolveDemoAuthEnabled({ MODE: 'production', DEV: false })).toBe(true) // mock build
    expect(resolveDemoAuthEnabled({ MODE: 'development', DEV: true, VITE_USE_API: 'true' })).toBe(true) // dev build
    expect(resolveDemoAuthEnabled({ MODE: 'production', DEV: false, VITE_USE_API: 'true' })).toBe(false) // live prod build
  })
})

describe('ApiAuthService demo role gating', () => {
  it('refuses listDemoUsers and switchDemoRole when demo auth is disabled', async () => {
    const service = new ApiAuthService(false)

    await expect(service.listDemoUsers()).resolves.toEqual([])
    await expect(service.switchDemoRole('system-administrator')).rejects.toMatchObject({
      name: 'AuthError',
      code: 'demo-disabled',
    } satisfies Partial<AuthError>)
  })
})
