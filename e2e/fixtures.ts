import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8787'
const IS_MOCK = !process.env.E2E_API_URL

/** Fictional demo people that exist only in the mock API seed (backend/mock/seed.ts). Password = ID + 3 digits. */
export const SARA = { id: 'EMP-001', name: 'Sara Ali', password: 'EMP-214' } // team one, already submitted
export const SALMA = { id: 'EMP-013', name: 'Salma Wael', password: 'EMP-529' } // team three, nothing yet
export const DALIA = { id: 'DM-01', name: 'Dalia Hegazy', password: 'DM-593' } // District Manager of team one
export const HANA = { id: 'MGR-01', name: 'Hana Mansour', password: 'MGR-137' } // Manager
export const OMAR = { id: 'EMP-002', name: 'Omar Hassan', password: 'EMP-358' } // team two

export async function resetMock(request: APIRequestContext) {
  if (IS_MOCK) await request.post(`${API_URL}/__reset`, { data: '' })
}

/** Calls the API directly, exactly as an attacker with a valid token could. */
export async function callApi(request: APIRequestContext, action: string, payload: unknown = {}, token?: string) {
  const res = await request.post(API_URL, { headers: { 'Content-Type': 'text/plain' }, data: JSON.stringify({ action, payload, token }) })
  return res.json() as Promise<{ ok: boolean; data?: any; error?: { code: string; message: string } }>
}

export async function apiLogin(request: APIRequestContext, who: { id: string; password: string }) {
  const r = await callApi(request, 'login', { identifier: who.id, password: who.password })
  expect(r.ok, JSON.stringify(r.error)).toBe(true)
  return r.data.token as string
}

export async function loginAs(page: Page, who: { id: string; password: string }, url: RegExp) {
  await page.goto('/login')
  await page.getByLabel('Name or ID').fill(who.id)
  await page.getByLabel('Password').fill(who.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(url)
}
export const loginAsEmployee = (page: Page, who = SARA) => loginAs(page, who, /\/dashboard$/)
export const loginAsDm = (page: Page) => loginAs(page, DALIA, /\/team$/)
export const loginAsManager = (page: Page) => loginAs(page, HANA, /\/manager$/)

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
