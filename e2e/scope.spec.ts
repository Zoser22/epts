import { apiLogin, callApi, DALIA, expect, HANA, loginAsDm, loginAsManager, OMAR, SALMA, SARA, test } from './fixtures'

test.describe('Who can see what', () => {
  test('API: an employee cannot read someone else, act as them, or use manager actions', async ({ request }) => {
    const t = await apiLogin(request, SARA)
    expect((await callApi(request, 'getPerson', { userId: OMAR.id }, t)).error?.code).toBe('NOT_FOUND')
    expect((await callApi(request, 'getPerson', { userId: 'EMP-999' }, t)).error?.code).toBe('NOT_FOUND') // same answer: IDs cannot be probed
    for (const a of ['getOverview', 'listPeople', 'listAudit', 'getTeam']) expect((await callApi(request, a, {}, t)).error?.code, a).toBe('FORBIDDEN')
    expect((await callApi(request, 'resetPassword', { userId: OMAR.id }, t)).error?.code).toBe('FORBIDDEN')
    const own = await callApi(request, 'getPerson', {}, t)
    expect(JSON.stringify(own.data)).not.toContain('code_hash')
  })

  test('API: a DM sees only their own team', async ({ request }) => {
    const t = await apiLogin(request, DALIA)
    expect((await callApi(request, 'getPerson', { userId: SARA.id }, t)).ok).toBe(true)
    expect((await callApi(request, 'getPerson', { userId: OMAR.id }, t)).error?.code).toBe('NOT_FOUND')
    expect((await callApi(request, 'getTeam', { teamId: 'T-TWO' }, t)).ok).toBe(false)
    expect((await callApi(request, 'editSubmission', { userId: SARA.id, periodId: '2026-11', answers: {} }, t)).error?.code).toBe('FORBIDDEN')
  })

  test('API: only a manager can edit; the change reaches the audit log', async ({ request }) => {
    const t = await apiLogin(request, HANA)
    const r = await callApi(request, 'editSubmission', { userId: SARA.id, periodId: '2026-11', answers: { Q1: { a: 180 } }, note: 'fix' }, t)
    expect(r.ok, JSON.stringify(r.error)).toBe(true)
    const audit = await callApi(request, 'listAudit', { limit: 20 }, t)
    expect(JSON.stringify(audit.data)).toContain(SARA.id)
  })

  test('DM screen: team members only, with my KPI as the team average', async ({ page }) => {
    await loginAsDm(page)
    await expect(page.getByTestId('team-average')).toBeVisible()
    await expect(page.getByTestId('members').locator('tr')).toHaveCount(7)
    await expect(page.locator('main')).not.toContainText('Omar Hassan')
    await page.getByRole('link', { name: 'Sara Ali' }).click()
    await expect(page.getByTestId('person-report')).toBeVisible()
    await page.getByLabel('Note').fill('Great month')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('Note added')).toBeVisible()
  })

  test('Manager screens: overview, reopen and edit, people, questions, audit', async ({ page }) => {
    await loginAsManager(page)
    await expect(page.getByTestId('co-average')).toBeVisible()
    await expect(page.getByTestId('team-ranking').locator('tr')).toHaveCount(3)
    await page.goto('/manager/person/EMP-001')
    await page.getByTestId('edit-answers').click()
    await page.getByTestId('edit-Q1').fill('150')
    await page.getByTestId('save-edit').click()
    await expect(page.getByText('Saved and written to the audit log')).toBeVisible()
    await page.getByTestId('reopen').click()
    await expect(page.getByText('Reopened. The employee')).toBeVisible()
    await page.goto('/manager/people')
    await page.getByTestId('reset-EMP-013').click()
    await expect(page.getByTestId('new-password')).toContainText('EMP-')
    await page.goto('/manager/questions')
    await expect(page.getByTestId('questions').locator('tr')).toHaveCount(7)
    await page.goto('/manager/audit')
    await expect(page.getByTestId('audit')).toContainText('EMP-001')
  })

  test('a reset password works and the old one stops', async ({ request }) => {
    const m = await apiLogin(request, HANA)
    const r = await callApi(request, 'resetPassword', { userId: SALMA.id }, m)
    expect(r.ok).toBe(true)
    expect((await callApi(request, 'login', { identifier: SALMA.id, password: SALMA.password })).ok).toBe(false)
    expect((await callApi(request, 'login', { identifier: SALMA.id, password: r.data.password })).ok).toBe(true)
  })
})
