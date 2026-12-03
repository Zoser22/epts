import { callApi, expect, loginAs, loginAsDm, loginAsEmployee, loginAsManager, SARA, test } from './fixtures'

test.describe('Sign in', () => {
  test('each role lands on its own home', async ({ page }) => {
    await loginAsEmployee(page)
    await expect(page.getByRole('heading', { name: /Hello, Sara/ })).toBeVisible()
    await page.getByRole('button', { name: 'Logout' }).first().click().catch(() => page.getByRole('button', { name: 'Logout' }).last().click())
    await loginAsDm(page)
    await page.evaluate(() => sessionStorage.clear())
    await loginAsManager(page)
  })

  test('login works by name too', async ({ page }) => {
    await loginAs(page, { id: 'sara ali', password: SARA.password }, /\/dashboard$/)
  })

  test('a wrong password gives one generic message', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Name or ID').fill('EMP-001')
    await page.getByLabel('Password').fill('EMP-000')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText(/incorrect|invalid/i)
    await expect(page).toHaveURL(/\/login$/)
  })

  test('protected pages redirect to login and roles cannot open each other\'s screens', async ({ page }) => {
    await page.goto('/manager')
    await expect(page).toHaveURL(/\/login$/)
    await loginAsEmployee(page)
    await page.goto('/manager/people')
    await expect(page).toHaveURL(/\/dashboard$/)
    await page.goto('/team')
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('the API refuses missing or invalid tokens', async ({ request }) => {
    expect((await callApi(request, 'getPerson', {})).error?.code).toBe('UNAUTHENTICATED')
    expect((await callApi(request, 'getPerson', {}, 'x'.repeat(64))).error?.code).toBe('UNAUTHENTICATED')
  })

  test('five wrong passwords lock the account for a while', async ({ request }) => {
    for (let i = 0; i < 5; i++) await callApi(request, 'login', { identifier: 'EMP-004', password: 'EMP-000' })
    const r = await callApi(request, 'login', { identifier: 'EMP-004', password: 'EMP-526' })
    expect(r.ok).toBe(false)
    expect(['LOCKED', 'RATE_LIMITED']).toContain(r.error?.code)
  })
})
