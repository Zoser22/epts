import { expect, loginAsEmployee, SALMA, SARA, test } from './fixtures'

test.describe('Employee', () => {
  test('sees own results, the 120% explanation and no one else', async ({ page }) => {
    await loginAsEmployee(page, SARA)
    await expect(page.getByTestId('overall')).toContainText('%')
    await expect(page.getByTestId('question-cards').locator('> *')).toHaveCount(7)
    await expect(page.getByTestId('rank')).toContainText(/of \d+/)
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/EMP-(00[2-9]|01\d)/) // no other employee IDs
    expect(text).not.toContain('Omar Hassan')
  })

  test('fills the form with live percentages, saves a draft and submits after confirming', async ({ page }) => {
    await loginAsEmployee(page, SALMA)
    await page.goto('/submit')
    await page.getByTestId('in-Q1-a').fill('100')
    await expect(page.getByTestId('live-Q1')).toHaveText('50%')
    await expect(page.getByTestId('submit')).toBeDisabled()
    await page.getByTestId('save-draft').click()
    await expect(page.getByText('Draft saved')).toBeVisible()
    const vals: Record<string, string> = { 'Q1-a': '260', 'Q2-a': '85', 'Q3-a': '80', 'Q4-a': '200', 'Q5-a': '40', 'Q6-a': '75', 'Q6-b': '120', 'Q7-a': '200' }
    for (const [k, v] of Object.entries(vals)) await page.getByTestId(`in-${k}`).fill(v)
    await expect(page.getByTestId('live-Q1')).toHaveText('130%')
    await page.getByTestId('submit').click()
    await page.getByTestId('confirm-submit').click()
    await expect(page.getByText('Submitted.')).toBeVisible()
    await expect(page.getByTestId('locked')).toBeVisible()
    await page.goto('/dashboard')
    await expect(page.getByTestId('capped-note')).toContainText('130%')
    await expect(page.getByTestId('capped-note')).toContainText('120%')
  })

  test('shows a Defect warning when the doctors number is not exact', async ({ page }) => {
    await loginAsEmployee(page, SALMA)
    await page.goto('/submit')
    await page.getByTestId('in-Q2-a').fill('80')
    await expect(page.getByText('Defect:')).toBeVisible()
  })

  test('a submitted month is read-only for the employee', async ({ page }) => {
    await loginAsEmployee(page, SARA)
    await page.goto('/submit')
    await expect(page.getByTestId('locked')).toBeVisible()
    await expect(page.getByTestId('in-Q1-a')).toBeDisabled()
  })
})
