import { expect, test } from '@playwright/test'

const API_BASE = process.env.E2E_API_URL || 'http://localhost:8080'
const DEV_EMAIL = process.env.E2E_USER_EMAIL || 'chuka.eze@meridia-central.gov'
const DEV_PASSWORD = process.env.E2E_USER_PASSWORD || 'demo1234'

test.describe('Journey A — Live backend core supervisory workflow', () => {
  test('signs in live, loads M2 modules (6.2–6.4), persists session across reload, and signs out', async ({
    page,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    // 1. Live regulator sign-in
    await page.goto('/login')
    await page.getByLabel(/email address/i).fill(DEV_EMAIL)
    await page.getByLabel(/^password/i).fill(DEV_PASSWORD)

    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/login') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /^sign in$/i }).click(),
    ])
    expect(loginRes.status()).toBe(200)

    await expect(page).toHaveURL(/\/app\/dashboard/)
    await expect(page.locator('main').getByRole('heading', { name: /command centre/i }).first()).toBeVisible()

    // Confirm real JWT + refresh token were stored
    const tokens = await page.evaluate(() => ({
      access: localStorage.getItem('atheris-reg-access-token'),
      refresh: localStorage.getItem('atheris-reg-refresh-token'),
    }))
    expect(tokens.access).toBeTruthy()
    expect(tokens.refresh).toBeTruthy()

    // 2. Reload verifies /api/v1/auth/me boot reconciliation keeps the session active
    const [meRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/me')),
      page.reload(),
    ])
    expect(meRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /command centre/i }).first()).toBeVisible()

    // 3. Module 6.2 — Risk Assessments & Supervisory Plans (live backend GETs)
    const [riskRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/risk-assessments') && r.request().method() === 'GET'),
      page.goto('/app/risk-assessments'),
    ])
    expect(riskRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /risk assessments/i }).first()).toBeVisible()

    const [planRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/supervisory-plans') && r.request().method() === 'GET'),
      page.goto('/app/supervisory-plans'),
    ])
    expect(planRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /supervisory plans/i }).first()).toBeVisible()

    // 4. Module 6.3 — Examinations, Findings, Evidence, Remediation (live backend GETs)
    const [examRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/examinations') && r.request().method() === 'GET'),
      page.goto('/app/examinations'),
    ])
    expect(examRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /examination register/i }).first()).toBeVisible()

    const [findingRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/findings') && r.request().method() === 'GET'),
      page.goto('/app/findings'),
    ])
    expect(findingRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /supervisory findings/i }).first()).toBeVisible()

    const [evidenceRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/evidence') && r.request().method() === 'GET'),
      page.goto('/app/evidence'),
    ])
    expect(evidenceRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /evidence repository/i }).first()).toBeVisible()

    const [remRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/remediation') && r.request().method() === 'GET'),
      page.goto('/app/remediation'),
    ])
    expect(remRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /follow-up & remediation/i }).first()).toBeVisible()

    // 5. Module 6.4 — Regulatory Returns & Early Warnings (live backend GETs)
    const [returnsRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/returns') && r.request().method() === 'GET'),
      page.goto('/app/returns'),
    ])
    expect(returnsRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /regulatory returns/i }).first()).toBeVisible()

    const [ewRes] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v1/early-warnings') && r.request().method() === 'GET'),
      page.goto('/app/early-warnings'),
    ])
    expect(ewRes.status()).toBe(200)
    await expect(page.locator('main').getByRole('heading', { name: /early warning alerts/i }).first()).toBeVisible()

    // 6. Verify no backend 4xx/5xx errors occurred across the entire Journey A sweep
    expect(failedApiCalls).toEqual([])
  })
})
