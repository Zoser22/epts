import { SARA, apiLogin, callApi, expect, loginAsAdmin, test } from './fixtures'

test.describe('Admin dashboard', () => {
  test('overview cards match the data', async ({ page }) => {
    await loginAsAdmin(page)
    await expect(page.getByTestId('stat-total-value')).toHaveText('5')
    await expect(page.getByTestId('stat-submitted-value')).toHaveText('2')
    await expect(page.getByTestId('stat-missing-value')).toHaveText('3')
    await expect(page.getByTestId('stat-average-value')).toHaveText(/%$/)
    await expect(page.getByTestId('employees-table').locator('tbody tr')).toHaveCount(5)
  })

  test('search filters the employees table', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByLabel('Search employees').fill('mona')
    const rows = page.getByTestId('employees-table').locator('tbody tr')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText('Mona Adel')
    await page.getByLabel('Search employees').fill('EMP-00')
    await expect(rows).toHaveCount(5)
  })

  test('month filter changes the counts and the table', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByTestId('overview-month').selectOption('2026-09')
    await expect(page).toHaveURL(/month=2026-09/)
    await expect(page.getByTestId('stat-submitted-value')).toHaveText('4')
    await expect(page.getByTestId('stat-missing-value')).toHaveText('1')
    await expect(page.getByTestId('row-EMP-004')).toContainText('Not submitted')
  })

  test('View details opens that employee for the selected month', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByTestId('overview-month').selectOption('2026-11')
    await expect(page.getByText('Performance for November 2026')).toBeVisible()
    await page.getByTestId(`row-${SARA.id}`).getByRole('link', { name: 'View details' }).click()
    await expect(page).toHaveURL(/\/admin\/employees\/EMP-001\?month=2026-11/)
    await expect(page.getByRole('heading', { name: SARA.name })).toBeVisible()
    await expect(page.getByTestId('kpi-card-K01')).toBeVisible()
  })

  test('compare shows a chart and a table for several employees', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByRole('link', { name: 'Compare' }).click()
    await expect(page.getByRole('img', { name: /Achievement comparison/ })).toBeVisible()
    await expect(page.locator('table tbody tr')).toHaveCount(3)
    await page.getByRole('tab', { name: 'Months' }).click()
    await expect(page.locator('table tbody tr')).toHaveCount(6)
  })

  test('exports the month as CSV', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByTestId('overview-month').selectOption('2026-11')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()])
    expect(download.suggestedFilename()).toBe('epts-2026-11.csv')
    const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'))
    expect(text).toContain('Employee ID,Employee name')
    expect(text.trim().split('\r\n')).toHaveLength(1 + 5 * 4)
  })

  test('exports the month as Excel', async ({ page }) => {
    await loginAsAdmin(page)
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Excel' }).click()])
    expect(download.suggestedFilename()).toBe('epts-2026-12.xlsx')
  })
})

test.describe('Admin management', () => {
  test('adding an employee issues a code that works once shown', async ({ page, request }) => {
    await loginAsAdmin(page)
    await page.getByRole('link', { name: 'Employees' }).click()
    await page.getByRole('button', { name: 'Add employee' }).click()
    await page.getByLabel('Employee ID').fill('EMP-077')
    await page.getByLabel('Full name').fill('Test Rep')
    await page.getByRole('button', { name: 'Add and issue code' }).click()
    const code = (await page.getByTestId('issued-code').textContent())!.trim()
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    const r = await callApi(request, 'login', { kind: 'employee', employeeId: 'EMP-077', accessCode: code })
    expect(r.ok).toBe(true)
  })

  test('changing a KPI target updates the open month', async ({ page, request }) => {
    await loginAsAdmin(page)
    await page.getByRole('link', { name: 'KPIs' }).click()
    await page.getByRole('button', { name: 'Edit Doctors Visited' }).click()
    await page.getByLabel('Monthly target').fill('300')
    await page.getByRole('button', { name: 'Save KPI' }).click()
    await expect(page.getByRole('cell', { name: '300' })).toBeVisible()
    const token = await apiLogin(request, { id: 'EMP-002', code: 'P3VW-8NHC' })
    const dash = await callApi(request, 'getMyDashboard', {}, token)
    expect(dash.data.report.kpis[0].target).toBe(300)
    const hist = await callApi(request, 'getMyHistory', { month: 11, year: 2026 }, token)
    expect(hist.data.report.kpis[0].target).toBe(250)
  })

  test('closing and starting the next month', async ({ page }) => {
    await loginAsAdmin(page)
    await page.getByRole('link', { name: 'Period' }).click()
    await page.getByRole('button', { name: /Close and start January 2027/ }).click()
    await page.getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByTestId('period-month')).toHaveText('January 2027')
    await expect(page.getByTestId('period-status')).toHaveText('Open for submissions')
  })
})
