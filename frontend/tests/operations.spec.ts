import { test, expect, type Page } from '@playwright/test'
import axe from 'axe-core'
async function check(page: Page) {
  await page.addScriptTag({ content: axe.source })
  const issues = await page.evaluate(async () => {
    const results = await (window as unknown as Window & { axe: typeof axe }).axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
  })
  expect.soft(issues).toEqual([])
}
test('historical filters never hide current work and locale persists', async ({ page }) => {
  await page.goto('/login')
  await page.getByText('Launch Demo').click()
  await expect(page.locator('.metric').nth(1).locator('strong')).toHaveText('3')
  await page.getByLabel('Date range').selectOption('Custom')
  await page.getByLabel('Start date').fill('2000-01-01')
  await page.getByLabel('End date').fill('2000-01-01')
  await expect(page.locator('.metric').nth(1).locator('strong')).toHaveText('3')
  await page.getByLabel('End date').fill('')
  await expect(page.getByText('Open incidents', { exact: true })).toBeVisible()
  await page.locator('.language').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.locator('main h1')).toHaveText('अवलोकन')
  await page.reload()
  await expect(page.getByText('सक्रिय घटनाएँ')).toBeVisible()
  await page.locator('.language').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
test('responsive checks, screenshots, and WCAG rule sampling', async ({ page }, info) => {
  test.setTimeout(100000)
  const sizes = [
    [320, 640],
    [375, 720],
    [390, 844],
    [414, 896],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
    [844, 390],
    [667, 375],
  ]
  async function inspect(name: string) {
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('.skeleton').first()).toHaveCount(0)
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), {
          timeout: 1800,
          message: name + ' ' + width,
        })
        .toBe(true)
      if ([390, 1366].includes(width)) {
        await page.screenshot({ path: info.outputPath(name + width + '.jpg') })
        await check(page)
      }
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await inspect('landing')
  await page.goto('/login')
  await inspect('login')
  await page.getByText('Launch Demo').click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  // Chromium may defer muted autoplay while the feed is below the fold.
  await page.locator('.feed video').first().scrollIntoViewIfNeeded()
  await expect(page.locator('.track-box')).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await inspect('overview')
  for (const route of [
    'command',
    'live',
    'plan',
    'zones',
    'incidents',
    'reports',
    'system-health',
    'settings',
  ]) {
    await page.goto('/dashboard/' + route)
    await inspect(route)
  }
})
test('inspect actual WebGL establishing shot and exploded model', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  await page.getByLabel('Scene quality').selectOption('Medium')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(page.locator('h1')).toBeInViewport()
  await page.waitForTimeout(1450)
  await page.screenshot({ path: info.outputPath('room.jpg') })
  await page.getByRole('link', { name: 'Technology' }).click()
  await page.getByLabel('Focus component 02').click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: info.outputPath('model.jpg') })
})
