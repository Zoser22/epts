import { ADMIN, KARIM_INACTIVE, SARA, expect, loginAsAdmin, loginAsEmployee, test } from './fixtures'

test.describe('Admin login', () => {
  test('correct credentials open the team overview', async ({ page }) => {
    await loginAsAdmin(page)
    await expect(page.getByRole('heading', { name: 'Team overview' })).toBeVisible()
  })

  test('wrong password shows a generic error', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('tab', { name: 'Admin' }).click()
    await page.getByLabel('Username').fill(ADMIN.username)
    await page.getByLabel('Password').fill('not-the-password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toHaveText('Invalid username or password')
    await expect(page).toHaveURL(/\/login$/)
  })
})

test.describe('Employee login', () => {
  test('valid ID and code open the dashboard with name, ID and month', async ({ page }) => {
    await loginAsEmployee(page)
    await expect(page.getByRole('heading', { name: 'Welcome, Sara' })).toBeVisible()
    await expect(page.getByTestId('employee-id')).toHaveText(SARA.id)
    await expect(page.getByTestId('current-month')).toHaveText('December 2026')
  })

  test('wrong code and unknown ID give the same message', async ({ page }) => {
    for (const [id, code] of [
      [SARA.id, 'AAAA-BBBB'],
      ['EMP-999', SARA.code],
    ]) {
      await page.goto('/login')
      await page.getByLabel('Employee ID').fill(id)
      await page.getByLabel('Access code').fill(code)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page.getByRole('alert')).toHaveText('Invalid ID or access code')
    }
  })

  test('inactive employees cannot sign in', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Employee ID').fill(KARIM_INACTIVE.id)
    await page.getByLabel('Access code').fill(KARIM_INACTIVE.code)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toHaveText('Invalid ID or access code')
  })

  test('five failed attempts lock the ID', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Employee ID').fill(SARA.id)
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Access code').fill(`WRONG-00${i}`)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
    }
    await page.getByLabel('Access code').fill(SARA.code)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('Too many failed attempts')
  })

  test('logout ends the session and protects pages again', async ({ page }) => {
    await loginAsEmployee(page)
    await page.getByRole('button', { name: 'Logout' }).first().click({ force: true })
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login$/)
  })
})
