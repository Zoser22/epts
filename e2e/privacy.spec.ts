import { OMAR, SARA, apiLogin, callApi, expect, loginAsEmployee, test } from './fixtures'

test.describe('Employee data privacy (enforced by the API, not the UI)', () => {
  test('an employee token is refused on every admin action', async ({ request }) => {
    const token = await apiLogin(request, SARA)
    for (const action of ['getTeamOverview', 'getEmployeeDashboard', 'compareEmployees', 'exportReport', 'listEmployees', 'saveEmployee', 'resetAccessCode', 'saveKpi', 'setReportingPeriod']) {
      const r = await callApi(request, action, { employeeId: OMAR.id, month: 12, year: 2026 }, token)
      expect(r.error?.code, action).toBe('FORBIDDEN')
    }
  })

  test("a forged employeeId never returns or changes another employee's data", async ({ request }) => {
    const token = await apiLogin(request, SARA)
    const dash = await callApi(request, 'getMyDashboard', { employeeId: OMAR.id }, token)
    expect(dash.data.report.employee_id).toBe(SARA.id)
    const hist = await callApi(request, 'getMyHistory', { employeeId: OMAR.id, month: 11, year: 2026 }, token)
    expect(hist.data.report.employee_id).toBe(SARA.id)

    const omarToken = await apiLogin(request, OMAR)
    const before = await callApi(request, 'getMyDashboard', {}, omarToken)
    await callApi(request, 'submitMyReport', { employeeId: OMAR.id, actuals: { K01: 1, K02: 1, K03: 1, K04: 1 } }, token)
    const after = await callApi(request, 'getMyDashboard', {}, omarToken)
    expect(after.data.report.kpis).toEqual(before.data.report.kpis)
  })

  test('missing, fake and logged-out tokens are refused', async ({ request }) => {
    expect((await callApi(request, 'getMyDashboard')).error?.code).toBe('UNAUTHENTICATED')
    expect((await callApi(request, 'getMyDashboard', {}, 'a'.repeat(64))).error?.code).toBe('UNAUTHENTICATED')
    const token = await apiLogin(request, SARA)
    await callApi(request, 'logout', {}, token)
    expect((await callApi(request, 'getMyDashboard', {}, token)).error?.code).toBe('UNAUTHENTICATED')
  })

  test('admin routes in the browser send an employee back to their dashboard', async ({ page }) => {
    await loginAsEmployee(page)
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/dashboard$/)
    await page.goto('/admin/employees/EMP-002')
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('the employee list never exposes access code hashes', async ({ request }) => {
    const admin = await apiLogin(request, 'admin')
    const r = await callApi(request, 'listEmployees', {}, admin)
    expect(JSON.stringify(r.data)).not.toContain('access_code_hash')
    expect(JSON.stringify(r.data)).not.toContain('v1$')
  })
})
