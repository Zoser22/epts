/**
 * Security and integration checks against a REAL Apps Script deployment.
 * Runs only when E2E_API_URL is set. Use a separate TEST spreadsheet and deployment:
 * it creates two test employees, saves a report for them in the open month, then deactivates them.
 *
 *   E2E_API_URL=https://script.google.com/macros/s/XXX/exec \
 *   E2E_ADMIN_USER=admin E2E_ADMIN_PASS='...' npm run test:live
 */
import { expect, test } from '@playwright/test'

const API = process.env.E2E_API_URL!
const ADMIN = { username: process.env.E2E_ADMIN_USER ?? '', password: process.env.E2E_ADMIN_PASS ?? '' }
const RUN = Date.now().toString(36).toUpperCase().slice(-5)
const A = `T${RUN}-A`
const B = `T${RUN}-B`

test.describe.configure({ mode: 'serial', timeout: 120_000 })

async function call(request: import('@playwright/test').APIRequestContext, action: string, payload: unknown = {}, token?: string) {
  const res = await request.post(API, { headers: { 'Content-Type': 'text/plain;charset=utf-8' }, data: JSON.stringify({ action, payload, token }), maxRedirects: 5 })
  expect(res.status(), `${action} HTTP status`).toBe(200)
  return (await res.json()) as { ok: boolean; data?: any; error?: { code: string; message: string } }
}

let admin = ''
let tokA = ''
let tokB = ''
let kpis: { kpi_id: string; target: number; active_status: string }[] = []

test('the web app answers and the admin can sign in', async ({ request }) => {
  expect(ADMIN.username && ADMIN.password, 'set E2E_ADMIN_USER and E2E_ADMIN_PASS').toBeTruthy()
  const bad = await call(request, 'login', { kind: 'admin', username: ADMIN.username, password: 'definitely-wrong' })
  expect(bad.error?.code).toBe('INVALID_CREDENTIALS')
  const r = await call(request, 'login', { kind: 'admin', ...ADMIN })
  expect(r.ok, JSON.stringify(r.error)).toBe(true)
  admin = r.data.token
  const k = await call(request, 'listKpis', {}, admin)
  kpis = k.data.filter((x: any) => x.active_status === 'ACTIVE')
  expect(kpis.length, 'add at least one active KPI first').toBeGreaterThan(0)
  const period = await call(request, 'getPeriod', {}, admin)
  expect(period.data.reporting_period_status, 'open the reporting period first').toBe('OPEN')
})

test('admin creates two employees; codes are hashed in the sheet and work for login', async ({ request }) => {
  const a = await call(request, 'saveEmployee', { isNew: true, employee: { employee_id: A, employee_name: 'E2E Test A', department: 'E2E', active_status: 'ACTIVE' } }, admin)
  const b = await call(request, 'saveEmployee', { isNew: true, employee: { employee_id: B, employee_name: 'E2E Test B', department: 'E2E', active_status: 'ACTIVE' } }, admin)
  expect(a.ok && b.ok).toBe(true)
  const list = await call(request, 'listEmployees', {}, admin)
  expect(JSON.stringify(list.data)).not.toContain(a.data.access_code)
  expect(JSON.stringify(list.data)).not.toContain('access_code_hash')
  tokA = (await call(request, 'login', { kind: 'employee', employeeId: A, accessCode: a.data.access_code })).data.token
  tokB = (await call(request, 'login', { kind: 'employee', employeeId: B, accessCode: b.data.access_code })).data.token
  expect(tokA).toMatch(/^[a-f0-9]{64}$/)
})

test('submission is computed on the server and updates in place', async ({ request }) => {
  const actuals = Object.fromEntries(kpis.map((k) => [k.kpi_id, k.target > 0 ? Math.round(k.target * 1.08) : 5]))
  const first = await call(request, 'submitMyReport', { actuals }, tokA)
  expect(first.ok, JSON.stringify(first.error)).toBe(true)
  for (const k of first.data.kpis) {
    const expected = k.target > 0 ? Math.round((k.actual / k.target) * 1000) / 10 : 0
    expect(k.achievement).toBe(expected)
  }
  const again = await call(request, 'submitMyReport', { actuals: { ...actuals, [kpis[0].kpi_id]: 1 } }, tokA)
  expect(again.ok).toBe(true)
  const rows = await call(request, 'exportReport', { month: first.data.month, year: first.data.year }, admin)
  expect(rows.data.filter((r: any) => r.employee_id === A)).toHaveLength(kpis.length)
  expect(rows.data.find((r: any) => r.employee_id === A && r.kpi_name === first.data.kpis[0].kpi_name).actual).toBe(1)
})

test('privacy: B cannot read or change A, and employees cannot use admin actions', async ({ request }) => {
  const forged = await call(request, 'getMyDashboard', { employeeId: A }, tokB)
  expect(forged.data.report.employee_id).toBe(B)
  const before = await call(request, 'getMyDashboard', {}, tokA)
  await call(request, 'submitMyReport', { employeeId: A, actuals: Object.fromEntries(kpis.map((k) => [k.kpi_id, 0])) }, tokB)
  const after = await call(request, 'getMyDashboard', {}, tokA)
  expect(after.data.report.kpis).toEqual(before.data.report.kpis)
  for (const action of ['getTeamOverview', 'listEmployees', 'exportReport', 'saveKpi', 'setReportingPeriod', 'resetAccessCode']) {
    const r = await call(request, action, { employeeId: A, month: 1, year: 2026 }, tokB)
    expect(r.error?.code, action).toBe('FORBIDDEN')
  }
})

test('sessions: fake and logged-out tokens are refused', async ({ request }) => {
  expect((await call(request, 'getMyDashboard', {}, 'b'.repeat(64))).error?.code).toBe('UNAUTHENTICATED')
  await call(request, 'logout', {}, tokB)
  expect((await call(request, 'getMyDashboard', {}, tokB)).error?.code).toBe('UNAUTHENTICATED')
})

test('rate limiting locks an ID after 5 failed logins', async ({ request }) => {
  const id = `T${RUN}-X`
  for (let i = 0; i < 5; i++) await call(request, 'login', { kind: 'employee', employeeId: id, accessCode: `WRONG${i}` })
  expect((await call(request, 'login', { kind: 'employee', employeeId: id, accessCode: 'WRONG9' })).error?.code).toBe('RATE_LIMITED')
})

test('formula text is stored as text, not run', async ({ request }) => {
  const r = await call(request, 'saveEmployee', { isNew: false, employee: { employee_id: B, employee_name: '=HYPERLINK("http://x")', department: 'E2E', active_status: 'ACTIVE' } }, admin)
  expect(r.ok).toBe(true)
  const list = await call(request, 'listEmployees', {}, admin)
  expect(list.data.find((e: any) => e.employee_id === B).employee_name).toBe('=HYPERLINK("http://x")')
})

test.afterAll(async ({ request }) => {
  if (!admin) return
  for (const id of [A, B]) await call(request, 'saveEmployee', { isNew: false, employee: { employee_id: id, employee_name: `E2E Test ${id.slice(-1)}`, department: 'E2E', active_status: 'INACTIVE' } }, admin)
})
