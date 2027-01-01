import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('portable placements and Hindi controls work on a phone', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await page.getByText('Launch Demo').click()
  await expect(page.locator('main h1')).toHaveText('Overview')
  await page.goto('/dashboard/plan')
  const marker = page.locator('.pin')
  await page.locator('.plan-sheet').press('Enter')
  await page.locator('.plan-sheet').press('ArrowRight')
  await expect(marker).toHaveCount(1)
  await page.getByLabel(/Orientation/).press('ArrowRight')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save positions' }).click()
  const buffer = await readFile(await (await downloading).path())
  expect(Object.values(JSON.parse(buffer.toString()).positions)).toEqual([
    { x: 0.51, y: 0.5, angle: 1 },
  ])
  await page.getByRole('button', { name: 'Remove marker' }).click()
  await expect(marker).toHaveCount(0)
  await page
    .getByLabel('Load positions')
    .setInputFiles({ name: 'layout.json', mimeType: 'application/json', buffer })
  await expect(marker).toHaveCount(1)
  await page.locator('.language').click()
  await expect(page.getByText('स्थितियाँ सहेजें')).toBeVisible()
  for (const route of [
    'plan',
    'incidents',
    'evidence',
    'audit-logs',
    'system-health',
    'settings',
    'zones',
  ]) {
    if (route !== 'plan') await page.goto('/dashboard/' + route)
    await expect(page.locator('main h1')).toHaveText(/[\u0900-\u097F]/)
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(
      true,
    )
    if (route === 'plan' || route === 'system-health')
      await page.screenshot({ path: info.outputPath(route + '-hi.png') })
  }
})
