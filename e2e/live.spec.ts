/**
 * Security checks against a REAL Apps Script deployment (use a TEST spreadsheet).
 *   E2E_API_URL=https://script.google.com/macros/s/XXX/exec \
 *   E2E_MANAGER_ID=MGR-01 E2E_MANAGER_PASS='...' E2E_EMPLOYEE_ID=EMP-001 E2E_EMPLOYEE_PASS='...' npm run test:live
 * Read-only apart from logins. Not run in this repo yet: it needs the live Sheet.
 */
import { expect, test } from '@playwright/test'

const API = process.env.E2E_API_URL!
const env = (k: string) => process.env[k] ?? ''
async function call(request: import('@playwright/test').APIRequestContext, action: string, payload: unknown = {}, token?: string) {
  const res = await request.post(API, { headers: { 'Content-Type': 'text/plain;charset=utf-8' }, data: JSON.stringify({ action, payload, token }), maxRedirects: 5 })
  expect(res.status()).toBe(200)
  return (await res.json()) as { ok: boolean; data?: any; error?: { code: string } }
}

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test('wrong password and bad tokens are refused', async ({ request }) => {
  expect((await call(request, 'login', { identifier: env('E2E_EMPLOYEE_ID'), password: 'definitely-wrong' })).error?.code).toBe('INVALID_CREDENTIALS')
  expect((await call(request, 'getPerson', {})).error?.code).toBe('UNAUTHENTICATED')
  expect((await call(request, 'getPerson', {}, "' OR 1=1")).error?.code).toBe('UNAUTHENTICATED')
})

test('an employee sees only themselves and no manager data', async ({ request }) => {
  const l = await call(request, 'login', { identifier: env('E2E_EMPLOYEE_ID'), password: env('E2E_EMPLOYEE_PASS') })
  expect(l.ok).toBe(true)
  const t = l.data.token
  expect((await call(request, 'getPerson', {}, t)).ok).toBe(true)
  for (const a of ['getOverview', 'listPeople', 'listAudit', 'getTeam']) expect((await call(request, a, {}, t)).error?.code, a).toBe('FORBIDDEN')
  expect(JSON.stringify((await call(request, 'getPerson', {}, t)).data)).not.toContain('code_hash')
})

test('a manager can read the overview and the audit log', async ({ request }) => {
  const l = await call(request, 'login', { identifier: env('E2E_MANAGER_ID'), password: env('E2E_MANAGER_PASS') })
  expect(l.ok).toBe(true)
  expect((await call(request, 'getOverview', {}, l.data.token)).ok).toBe(true)
  expect((await call(request, 'listAudit', { limit: 5 }, l.data.token)).ok).toBe(true)
})
