import { expect, test, type Page } from '@playwright/test'

const API_BASE = process.env.E2E_API_URL || 'http://localhost:8080'
const MAILPIT_BASE = process.env.E2E_MAILPIT_URL || 'http://127.0.0.1:8025'
const DEV_PASSWORD = process.env.E2E_USER_PASSWORD || 'demo1234'

const RWANDA_BANKS = [
  'Access Bank Rwanda',
  'Bank of Africa Rwanda',
  'Bank of Kigali',
  'BPR Bank Rwanda',
  'Ecobank Rwanda',
  'Equity Bank Rwanda',
  'Guaranty Trust Bank Rwanda',
  'I&M Bank Rwanda',
  'NCBA Bank Rwanda',
]

async function signInRegulator(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel(/email address/i).fill(email)
  await page.getByLabel(/^password/i).fill(DEV_PASSWORD)
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/v1/auth/login') && r.request().method() === 'POST'),
    page.getByRole('button', { name: /^sign in$/i }).click(),
  ])
  expect(res.status()).toBe(200)
  await expect(page).toHaveURL(/\/app\/dashboard/)
}

async function signInPortal(page: Page, email: string, password: string, institutionCode = 'MCB-001') {
  await page.goto('/portal/login')
  await page.getByLabel(/institution code/i).fill(institutionCode)
  await page.getByLabel(/authorised user email/i).fill(email)
  await page.getByLabel(/^password/i).fill(password)
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/v1/auth/portal-login') && r.request().method() === 'POST'),
    page.getByRole('button', { name: /sign in/i }).click(),
  ])
  expect(res.status()).toBe(200)
}

test.describe('Client Demo — Remaining Live End-to-End Scenarios', () => {
  test('Scenario 1: All 9 Rwandan commercial banks & Bank of Kigali 7 profile tabs', async ({ page }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    await signInRegulator(page, 'daniel.adeyemi@meridia-central.gov')

    // 1. Verify all 9 Rwandan banks are returned by the live backend and visible in the Registry
    await page.goto('/app/institutions')
    await expect(page.getByText(/58 records/i)).toBeVisible({ timeout: 10000 })

    // Verify all 9 banks exist in the live API response via the authenticated page context
    const rwandaInApi = await page.evaluate(async (apiBase) => {
      const token = localStorage.getItem('atheris-reg-access-token')
      const resp = await fetch(`${apiBase}/api/v1/institutions`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const list = (await resp.json()) as Array<{ tradingName: string; country: string; code: string }>
      return list.filter((i) => i.country === 'Rwanda').map((i) => i.tradingName)
    }, API_BASE)
    for (const bank of RWANDA_BANKS) {
      expect(rwandaInApi).toContain(bank)
    }

    // Search for Bank of Kigali in the UI table and open it
    const searchInput = page.getByPlaceholder(/search/i).first()
    await searchInput.fill('Bank of Kigali')
    await expect(page.getByText('Bank of Kigali').first()).toBeVisible()

    // 2. Open Bank of Kigali profile and verify every major tab
    await page.goto('/app/institutions/00000001-00cb-40cb-a0cc-0000001887a4')
    await expect(page.getByRole('heading', { name: /Bank of Kigali/i }).first()).toBeVisible({ timeout: 10000 })

    // Overview tab
    await expect(page.getByText(/Risk Profile Summary/i)).toBeVisible()
    await expect(page.getByText(/Capital Adequacy/i).first()).toBeVisible()

    // Corporate Profile tab
    await page.getByRole('tab', { name: /Corporate Profile/i }).click()
    await expect(page.getByText('BNR/CB/1966/001', { exact: true })).toBeVisible()
    await expect(page.getByText('RDB-100000101', { exact: true })).toBeVisible()
    await expect(page.getByText('RWF', { exact: true })).toBeVisible()
    await expect(page.getByText(/Kigali, Rwanda/i).first()).toBeVisible()

    // Ownership & Group tab
    await page.getByRole('tab', { name: /Ownership & Group/i }).click()
    await expect(page.getByText('BK Group Plc').first()).toBeVisible()
    await expect(page.getByText('BK General Insurance Ltd').first()).toBeVisible()

    // Board & Management tab
    await page.getByRole('tab', { name: /Board & Management/i }).click()
    await expect(page.getByText(/Board & Key Officers \(8\)/i)).toBeVisible()

    // Financial Performance tab
    await page.getByRole('tab', { name: /Financial Performance/i }).click()
    await expect(page.getByText('Q3 2026').first()).toBeVisible()
    await expect(page.getByText('Q4 2024').first()).toBeVisible()

    // Prudential Indicators tab
    await page.getByRole('tab', { name: /Prudential Indicators/i }).click()
    await expect(page.getByText(/Capital adequacy ratio/i)).toBeVisible()
    await expect(page.getByText(/Within threshold/i).first()).toBeVisible()

    // Risk Profile tab
    await page.getByRole('tab', { name: /Risk Profile/i }).click()
    await expect(page.getByText(/CAMELS-style Rating Dimensions/i)).toBeVisible()
    await expect(page.getByText(/2026 Annual Risk Assessment/i)).toBeVisible()

    expect(failedApiCalls).toEqual([])
  })

  test('Scenario 2: Portal User Provisioning + Real Welcome Email in Mailpit + New User Login', async ({
    page,
    request,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    const uniqueSuffix = Date.now().toString().slice(-5)
    const newUserEmail = `eric.habimana.${uniqueSuffix}@meridianbank.demo`

    await signInPortal(page, 'grace.mbeki@meridianbank.demo', DEV_PASSWORD, 'MCB-001')
    await expect(page).toHaveURL(/\/portal\/dashboard/)

    // Provision a new institution portal user via the live API (same endpoint /portal/users uses)
    const createdUser = await page.evaluate(
      async ({ apiBase, email }) => {
        const token = localStorage.getItem('atheris-reg-access-token')
        const resp = await fetch(`${apiBase}/api/v1/portal/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fullName: 'Eric Habimana',
            email,
            jobTitle: 'Senior Compliance Analyst',
            roleKey: 'institution-submitter',
          }),
        })
        return { status: resp.status, body: await resp.json() }
      },
      { apiBase: API_BASE, email: newUserEmail },
    )
    expect(createdUser.status).toBe(201)

    // Verify Eric Habimana appears in /portal/users UI
    await page.goto('/portal/users')
    await expect(page.getByText(newUserEmail)).toBeVisible({ timeout: 10000 })

    // Verify REAL Welcome Email arrived in Mailpit and extract Temporary Password
    let matchedMsgId: string | null = null
    for (let attempt = 0; attempt < 10; attempt++) {
      const mpRes = await request.get(`${MAILPIT_BASE}/api/v1/messages`)
      expect(mpRes.status()).toBe(200)
      const mpJson = (await mpRes.json()) as {
        messages: Array<{ ID: string; Subject: string; To: Array<{ Address: string }> }>
      }
      const match = mpJson.messages.find((m) =>
        m.To.some((t) => t.Address.toLowerCase() === newUserEmail.toLowerCase()),
      )
      if (match) {
        matchedMsgId = match.ID
        expect(match.Subject).toMatch(/Welcome to Atheris Reg Institution Portal/i)
        break
      }
      await page.waitForTimeout(500)
    }
    expect(matchedMsgId).toBeTruthy()

    const msgDetailRes = await request.get(`${MAILPIT_BASE}/api/v1/message/${matchedMsgId}`)
    expect(msgDetailRes.status()).toBe(200)
    const msgDetail = (await msgDetailRes.json()) as { Text: string; HTML: string }
    const pwMatch = msgDetail.Text.match(/Temporary Password:\s*(\S+)/)
    expect(pwMatch).toBeTruthy()
    const tempPassword = pwMatch![1]

    // Open Mailpit Web UI in browser to visually verify it loads cleanly
    await page.goto(MAILPIT_BASE)
    await expect(page.getByText(newUserEmail).first()).toBeVisible({ timeout: 10000 })

    // Sign into Institution Portal as the brand-new user using the temporary password from Mailpit
    await page.goto('/portal/login')
    await page.evaluate(() => localStorage.clear())
    await signInPortal(page, newUserEmail, tempPassword, 'MCB-001')
    // Must land on /account/change-password (first-login forced change) or /portal/dashboard
    await expect(page).toHaveURL(/\/(account\/change-password|portal\/dashboard)/)
    expect(failedApiCalls).toEqual([])
  })

  test('Scenario 3: Portal Remediation Update & Outbound Message -> Regulator Visibility', async ({
    page,
  }) => {
    const failedApiCalls: string[] = []
    page.on('response', (res) => {
      if (res.url().startsWith(API_BASE) && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })

    await signInPortal(page, 'grace.mbeki@meridianbank.demo', DEV_PASSWORD, 'MCB-001')
    await expect(page).toHaveURL(/\/portal\/dashboard/)

    // 1. Submit a live remediation progress update on CAP-2026-003 via /portal/remediation
    const noteText = `Live client-demo remediation update (${Date.now().toString().slice(-4)}): AML alert triage rules deployed in production.`
    await page.goto('/portal/remediation')
    await expect(page.getByText('CAP-2026-003').first()).toBeVisible({ timeout: 10000 })
    await page.getByText('CAP-2026-003').first().click()

    const updateBox = page.locator('textarea').first()
    await expect(updateBox).toBeVisible({ timeout: 5000 })
    await updateBox.fill(noteText)

    const [capRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/remediation/') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /submit progress update|submit update|record update/i }).first().click(),
    ])
    expect(capRes.status()).toBeLessThan(300)

    // 2. Send an outbound message from /portal/messages
    const msgSubject = `Q4 Liquidity Buffer Confirmation ${Date.now().toString().slice(-4)}`
    await page.goto('/portal/messages')
    await page.getByRole('button', { name: /new message|compose/i }).first().click()
    await page.getByLabel(/subject/i).fill(msgSubject)
    await page.getByRole('textbox', { name: /message/i }).fill('Confirming our Q4 2026 liquidity buffer remains above 130% LCR.')

    const [msgRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/portal/messages') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /^send/i }).first().click(),
    ])
    expect(msgRes.status()).toBeLessThan(300)
    await expect(page.getByText(msgSubject).first()).toBeVisible({ timeout: 10000 })

    // 3. Sign into Regulator as Daniel Adeyemi and confirm CAP-2026-003 shows the updated note
    await page.evaluate(() => localStorage.clear())
    await signInRegulator(page, 'daniel.adeyemi@meridia-central.gov')
    await page.goto('/app/remediation')
    await expect(page.getByText('CAP-2026-003').first()).toBeVisible({ timeout: 10000 })

    // Confirm the update persisted in the live backend GET /api/v1/remediation
    const capVisibleToRegulator = await page.evaluate(
      async ({ apiBase, expectedNote }) => {
        const token = localStorage.getItem('atheris-reg-access-token')
        const resp = await fetch(`${apiBase}/api/v1/remediation`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const raw = await resp.text()
        return raw.includes(expectedNote)
      },
      { apiBase: API_BASE, expectedNote: noteText },
    )
    expect(capVisibleToRegulator).toBe(true)
    expect(failedApiCalls).toEqual([])
  })
})
