import { OMAR, apiLogin, callApi, expect, loginAsAdmin, loginAsEmployee, test } from './fixtures'

const fill = async (page: import('@playwright/test').Page, values: [string, string][]) => {
  for (const [name, v] of values) await page.getByLabel(name, { exact: true }).fill(v)
}

test.describe('Monthly submission', () => {
  test('requires every KPI and rejects non-numbers', async ({ page }) => {
    await loginAsEmployee(page)
    await page.getByRole('link', { name: 'Submit Monthly Performance' }).click()
    await fill(page, [
      ['Doctors Visited', '270'],
      ['Pharmacies Visited', '-5'],
      ['New Accounts', 'ten'],
    ])
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.getByText('Please fill in every KPI with a whole number.')).toBeVisible()
    await expect(page.getByText('Required')).toBeVisible()
    await expect(page.getByText('Enter a whole number, 0 or more')).toHaveCount(2)
    await expect(page).toHaveURL(/\/submit$/)
  })

  test('calculates achievement automatically, uncapped', async ({ page }) => {
    await loginAsEmployee(page)
    await page.goto('/submit')
    await fill(page, [
      ['Doctors Visited', '270'],
      ['Pharmacies Visited', '92'],
      ['New Accounts', '14'],
      ['Follow-up Visits', '80'],
    ])
    await expect(page.getByTestId('preview-K01')).toHaveText('108.0%')
    await expect(page.getByTestId('preview-K02')).toHaveText('92.0%')
    await expect(page.getByTestId('preview-K03')).toHaveText('70.0%')
    await expect(page.getByTestId('preview-K04')).toHaveText('100.0%')
    await expect(page.getByTestId('preview-overall')).toHaveText('92.5%')
  })

  test('submits and shows the result on both dashboards immediately', async ({ page }) => {
    await loginAsEmployee(page)
    await page.goto('/submit')
    await fill(page, [
      ['Doctors Visited', '270'],
      ['Pharmacies Visited', '92'],
      ['New Accounts', '14'],
      ['Follow-up Visits', '80'],
    ])
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByText('Your report is saved')).toBeVisible()
    await expect(page.getByTestId('overall-achievement')).toHaveText('92.5%')
    await expect(page.getByTestId('kpi-card-K01').getByTestId('kpi-achievement')).toHaveText('108.0%')
    await expect(page.getByTestId('kpi-card-K01').getByText('Achieved')).toBeVisible()

    await page.evaluate(() => sessionStorage.clear())
    await loginAsAdmin(page)
    const row = page.getByTestId('row-EMP-001')
    await expect(row).toContainText('92.5%')
    await expect(row).toContainText('On track')
  })

  test('updating the report changes values without creating a duplicate', async ({ page, request }) => {
    await loginAsEmployee(page)
    await page.goto('/submit')
    await fill(page, [
      ['Doctors Visited', '200'],
      ['Pharmacies Visited', '100'],
      ['New Accounts', '20'],
      ['Follow-up Visits', '80'],
    ])
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.getByTestId('overall-achievement')).toHaveText('95.0%')

    await page.getByRole('link', { name: 'Update Monthly Performance' }).click()
    await expect(page.getByLabel('Doctors Visited', { exact: true })).toHaveValue('200')
    await fill(page, [['Doctors Visited', '250']])
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByTestId('overall-achievement')).toHaveText('100.0%')

    // Still exactly one report for the month, with 4 KPI rows.
    const admin = await apiLogin(request, 'admin')
    const overview = await callApi(request, 'getTeamOverview', { month: 12, year: 2026 }, admin)
    expect(overview.data.submitted).toBe(3) // seed had 2; Sara's report counts once
    const rows = await callApi(request, 'exportReport', { month: 12, year: 2026 }, admin)
    expect(rows.data.filter((r: any) => r.employee_id === 'EMP-001')).toHaveLength(4)
  })

  test('a KPI with a target of 0 shows 0% instead of an error', async ({ page, request }) => {
    const admin = await apiLogin(request, 'admin')
    await callApi(request, 'saveKpi', { kpi: { kpi_name: 'Samples Given', target: 0 } }, admin)
    await loginAsEmployee(page)
    await page.goto('/submit')
    await page.getByLabel('Samples Given', { exact: true }).fill('12')
    await expect(page.getByTestId('preview-K05')).toHaveText('0.0%')
  })
})

test.describe('History', () => {
  test('lists previous months and shows the selected month', async ({ page }) => {
    await loginAsEmployee(page)
    await page.getByRole('link', { name: 'History' }).click()
    const select = page.getByTestId('history-month')
    await expect(select).toHaveValue('2026-11')
    await expect(select.locator('option')).toHaveCount(6)
    await expect(page.getByTestId('overall-achievement')).not.toHaveText('—')
    const nov = await page.getByTestId('overall-achievement').textContent()
    await select.selectOption('2026-06')
    await expect(page.getByTestId('overall-achievement')).not.toHaveText(nov!)
    await expect(page.getByTestId('kpi-card-K01')).toBeVisible()
    // History has no edit controls.
    await expect(page.getByRole('button', { name: /save|submit/i })).toHaveCount(0)
  })

  test('closed months are read-only', async ({ page, request }) => {
    const admin = await apiLogin(request, 'admin')
    await callApi(request, 'setReportingPeriod', { month: 12, year: 2026, status: 'CLOSED' }, admin)
    await loginAsEmployee(page)
    await expect(page.getByRole('link', { name: /Monthly Performance/ })).toHaveCount(0)
    await page.goto('/submit')
    await expect(page.getByText('period is closed, so this report is read-only')).toBeVisible()
    await expect(page.getByLabel('Doctors Visited', { exact: true })).toBeDisabled()
    // And the server refuses a direct write.
    const token = await apiLogin(request, OMAR)
    const r = await callApi(request, 'submitMyReport', { actuals: { K01: 1, K02: 1, K03: 1, K04: 1 } }, token)
    expect(r.error?.code).toBe('PERIOD_CLOSED')
  })
})
