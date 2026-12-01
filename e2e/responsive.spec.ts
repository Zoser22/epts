import { expect, loginAsAdmin, loginAsEmployee, test } from './fixtures'

test.describe('Responsive layout', () => {
  test('navigation adapts to the screen', async ({ page }, info) => {
    await loginAsEmployee(page)
    const sidebar = page.getByRole('complementary', { name: 'Sidebar' })
    const bottom = page.getByRole('navigation', { name: 'Mobile' })
    if (info.project.name === 'mobile') {
      await expect(sidebar).toBeHidden()
      await expect(bottom).toBeVisible()
      await bottom.getByRole('link', { name: 'History' }).click()
      await expect(page).toHaveURL(/\/history$/)
    } else {
      await expect(sidebar).toBeVisible()
      await expect(bottom).toBeHidden()
    }
  })

  test('KPI cards stack on phones and sit side by side on desktop', async ({ page }, info) => {
    await loginAsEmployee(page)
    await page.goto('/history')
    const a = await page.getByTestId('kpi-card-K01').boundingBox()
    const b = await page.getByTestId('kpi-card-K02').boundingBox()
    if (info.project.name === 'mobile') expect(b!.y).toBeGreaterThan(a!.y + a!.height - 1)
    else expect(Math.abs(b!.y - a!.y)).toBeLessThan(2)
  })

  test('no screen is wider than the viewport', async ({ page }) => {
    // Compare against the configured viewport: on phones a too-wide page also widens window.innerWidth.
    const width = page.viewportSize()!.width
    await loginAsAdmin(page)
    for (const path of ['/admin', '/admin/employees', '/admin/compare', '/admin/kpis', '/admin/period']) {
      await page.goto(path)
      await expect(page.locator('main h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
    }
    await page.evaluate(() => sessionStorage.clear())
    await loginAsEmployee(page)
    for (const path of ['/dashboard', '/submit', '/history']) {
      await page.goto(path)
      await expect(page.locator('main h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
    }
  })
})
