import { expect, test } from '@playwright/test'

const API_BASE = process.env.E2E_API_URL || 'http://localhost:8080'
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'samuel.tunde@meridia-central.gov'
const REGULATOR_EMAIL = process.env.E2E_USER_EMAIL || 'amara.osei@meridia-central.gov'
const PORTAL_CODE = process.env.E2E_PORTAL_CODE || 'MCB-001'
const PORTAL_EMAIL = process.env.E2E_PORTAL_EMAIL || 'grace.mbeki@meridianbank.demo'
const DEV_PASSWORD = process.env.E2E_USER_PASSWORD || 'demo1234'

test.describe('Journeys B–E — M3 live backend modules & Institution Portal', () => {
  test('Journeys B, C, E (Regulator): Prudential, Regulatory, Specialist, Enforcement, Intelligence', async ({
    page,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    // Sign in as Director of Supervision
    await page.goto('/login')
    await page.getByLabel(/email address/i).fill(REGULATOR_EMAIL)
    await page.getByLabel(/^password/i).fill(DEV_PASSWORD)
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/login') && r.status() === 200),
      page.getByRole('button', { name: /^sign in$/i }).click(),
    ])
    await expect(page).toHaveURL(/\/app\/dashboard/)

    // Journey B — Prudential & Regulatory
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/prudential/stress-tests') && r.status() === 200),
      page.goto('/app/prudential/stress-testing'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/prudential/indicators') && r.status() === 200),
      page.goto('/app/prudential/indicators'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/regulatory/frameworks') && r.status() === 200),
      page.goto('/app/regulatory/frameworks'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/regulatory/obligations') && r.status() === 200),
      page.goto('/app/regulatory/obligations'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/regulatory/correspondence') && r.status() === 200),
      page.goto('/app/regulatory/correspondence'),
    ])

    // Journey C — Specialist & Enforcement
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/specialist/assessments') && r.status() === 200),
      page.goto('/app/specialist/cybersecurity'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/enforcement/cases') && r.status() === 200),
      page.goto('/app/enforcement'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/enforcement/directives') && r.status() === 200),
      page.goto('/app/directives'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/enforcement/sanctions') && r.status() === 200),
      page.goto('/app/sanctions'),
    ])

    // Journey E — Intelligence & Reports
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/intelligence/reports') && r.status() === 200),
      page.goto('/app/reports'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/intelligence/systemic-risk') && r.status() === 200),
      page.goto('/app/intelligence'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/intelligence/peer-benchmarking') && r.status() === 200),
      page.goto('/app/peer-benchmarking'),
    ])

    expect(failedApiCalls).toEqual([])
  })

  test('Journey D (Administration): System Administrator loads Users, Roles, Teams, and Audit Trail', async ({
    page,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    await page.goto('/login')
    await page.getByLabel(/email address/i).fill(ADMIN_EMAIL)
    await page.getByLabel(/^password/i).fill(DEV_PASSWORD)
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/login') && r.status() === 200),
      page.getByRole('button', { name: /^sign in$/i }).click(),
    ])
    await expect(page).toHaveURL(/\/app\/dashboard/)

    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/admin/users') && r.status() === 200),
      page.goto('/app/admin/users'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/admin/roles') && r.status() === 200),
      page.goto('/app/admin/roles'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/admin/teams') && r.status() === 200),
      page.goto('/app/admin/teams'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/admin/audit-trail') && r.status() === 200),
      page.goto('/app/admin/audit-trail'),
    ])

    expect(failedApiCalls).toEqual([])
  })

  test('Portal Journey (6.10): Institution Administrator signs in and loads scoped live Portal pages', async ({
    page,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    await page.goto('/portal/login')
    await page.getByLabel(/institution code/i).fill(PORTAL_CODE)
    await page.getByLabel(/authorised user email/i).fill(PORTAL_EMAIL)
    await page.getByLabel(/^password/i).fill(DEV_PASSWORD)
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/portal-login') && r.status() === 200),
      page.getByRole('button', { name: /sign in/i }).click(),
    ])
    await expect(page).toHaveURL(/\/portal\/dashboard/)

    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/returns') && r.status() === 200),
      page.goto('/portal/returns'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/remediation') && r.status() === 200),
      page.goto('/portal/remediation'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/enforcement/directives') && r.status() === 200),
      page.goto('/portal/directives'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/portal/messages') && r.status() === 200),
      page.goto('/portal/messages'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/portal/documents') && r.status() === 200),
      page.goto('/portal/documents'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/portal/users') && r.status() === 200),
      page.goto('/portal/users'),
    ])
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/portal/profile') && r.status() === 200),
      page.goto('/portal/profile'),
    ])

    expect(failedApiCalls).toEqual([])
  })
})
