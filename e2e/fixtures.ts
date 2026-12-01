import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8787'
const IS_MOCK = !process.env.E2E_API_URL

/** Demo accounts that exist only in the mock API seed (backend/mock/seed.ts). */
export const ADMIN = { username: 'admin', password: 'EptsDemo!2026' }
export const SARA = { id: 'EMP-001', name: 'Sara Ali', code: 'K7MQ-4TRX' }
export const OMAR = { id: 'EMP-002', name: 'Omar Hassan', code: 'P3VW-8NHC' }
export const KARIM_INACTIVE = { id: 'EMP-006', code: 'R5GC-3UVD' }

export async function resetMock(request: APIRequestContext) {
  if (IS_MOCK) await request.post(`${API_URL}/__reset`, { data: '' })
}

/** Calls the API directly, exactly as an attacker with a valid token could. */
export async function callApi(request: APIRequestContext, action: string, payload: unknown = {}, token?: string) {
  const res = await request.post(API_URL, { headers: { 'Content-Type': 'text/plain' }, data: JSON.stringify({ action, payload, token }) })
  return res.json() as Promise<{ ok: boolean; data?: any; error?: { code: string; message: string } }>
}

export async function apiLogin(request: APIRequestContext, who: { id: string; code: string } | 'admin') {
  const payload = who === 'admin' ? { kind: 'admin', ...ADMIN } : { kind: 'employee', employeeId: who.id, accessCode: who.code }
  const r = await callApi(request, 'login', payload)
  expect(r.ok, JSON.stringify(r.error)).toBe(true)
  return r.data.token as string
}

export async function loginAsEmployee(page: Page, who = SARA) {
  await page.goto('/login')
  await page.getByLabel('Employee ID').fill(who.id)
  await page.getByLabel('Access code').fill(who.code)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

export async function loginAsAdmin(page: Page) {
  await page.goto('/login')
  await page.getByRole('tab', { name: 'Admin' }).click()
  await page.getByLabel('Username').fill(ADMIN.username)
  await page.getByLabel('Password').fill(ADMIN.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin$/)
}

export const test = base.extend<{ fresh: void }>({
  fresh: [
    async ({ request }, use) => {
      await resetMock(request)
      await use()
    },
    { auto: true },
  ],
})
export { expect }
