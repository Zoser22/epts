import { expect, loginAsDm, loginAsEmployee, loginAsManager, test } from './fixtures'

const noOverflow = async (page: import('@playwright/test').Page, paths: string[]) => {
  const width = page.viewportSize()!.width
  for (const path of paths) {
    await page.goto(path)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
  }
}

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

  test('no screen is wider than the viewport', async ({ page }) => {
    await loginAsManager(page)
    await noOverflow(page, ['/manager', '/manager/people', '/manager/teams', '/manager/compare', '/manager/reports', '/manager/questions', '/manager/periods', '/manager/settings', '/manager/audit', '/manager/person/EMP-001'])
    await page.evaluate(() => sessionStorage.clear())
    await loginAsDm(page)
    await noOverflow(page, ['/team', '/team/compare', '/team/reports'])
    await page.evaluate(() => sessionStorage.clear())
    await loginAsEmployee(page)
    await noOverflow(page, ['/dashboard', '/submit', '/history'])
  })
})
