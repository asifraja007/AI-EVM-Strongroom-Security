import { readFile } from 'node:fs/promises'
import { brand } from '../src/config/brand'
import { test, expect, type Page } from '@playwright/test'
async function demo(page: Page, role = 'Administrator') {
  await page.goto('/login')
  await page.getByLabel('Demo role').selectOption(role)
  await page.getByText('Launch Demo').click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
}
const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  errors.set(page, [])
  page.on('pageerror', (e) => errors.get(page)!.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
      errors.get(page)!.push(m.text())
  })
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
})
test('scroll forward and backward, interact with the 3D model and navigate', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
  await page.getByText('Explore Technology').click()
  await expect(page.getByText('Intelligence Starts at the Edge.')).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 2, behavior: 'instant' }))
  await expect(page.getByText('Person tracked')).toBeVisible()
  await page.getByText('Simulate crossing').click()
  await expect(page.getByText('Crossing · Incident created')).toBeVisible()
  await page.getByRole('link', { name: 'Technology' }).click()
  await expect(page.getByLabel('Focus component 02', { exact: true })).toBeVisible()
  await page.getByLabel('Focus component 02', { exact: true }).click()
  await expect(page.getByText('Focuses incoming light onto the sensor.')).toBeVisible()
  await page.getByText('Assemble', { exact: true }).click()
  await page.getByText('Disassemble', { exact: true }).click()
  await page.getByText('Reset view').click()
  await page.getByRole('link', { name: 'Overview' }).click()
  await expect(page.locator('h1')).toBeVisible()
  await page.getByRole('link', { name: 'FAQ' }).click()
  await page.getByText('What does MATKAVACH monitor?').click()
  await expect(page.getByText(/MATKAVACH is designed/)).toBeVisible()
})
test('simulate, acknowledge, add notes, resolve, inspect evidence and logout', async ({ page }) => {
  await demo(page)
  page.on('dialog', (d) => d.accept())
  await expect(page.locator('.track-box')).toBeVisible()
  await page.getByText('Simulate breach').click()
  await expect(page.locator('.metric').nth(1).locator('strong')).toHaveText('4')
  const banner = page.getByText(/Critical incident INC-1085/)
  const site = page.getByRole('combobox', { name: 'Site', exact: true })
  await expect(banner).toBeVisible()
  await site.selectOption('Annex')
  await expect(banner).toBeHidden()
  await site.selectOption('All sites')
  await banner.click()
  const drawer = page.getByRole('dialog')
  await drawer.getByText('Acknowledge', { exact: true }).click()
  await expect(drawer.locator('.badge').last()).toHaveText('Acknowledged')
  await drawer.getByLabel('Investigation notes').fill('Review complete')
  await drawer.getByText('Add note').click()
  await expect(drawer.getByText('Review complete')).toBeVisible()
  await drawer.getByText('Resolve', { exact: true }).click()
  await expect(drawer.locator('.badge').last()).toHaveText('Resolved')
  await drawer.getByText('Preview video').click()
  await expect(page.locator('video')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByLabel('Close', { exact: true }).click()
  await expect(banner).toBeHidden()
  await page.getByLabel('Logout', { exact: true }).click()
  await page.getByText('Confirm logout').click()
  await expect(page).toHaveURL(/login/)
})
test('offline / reconnect and configuration changes', async ({ page }) => {
  await demo(page)
  await page.getByLabel('Cameras', { exact: true }).click()
  await page.getByText('Simulate offline').first().click()
  await expect(page.locator('article').first().getByText('Offline', { exact: true })).toBeVisible()
  await page.getByLabel('Live Monitoring', { exact: true }).click()
  await page.getByText('Reconnect', { exact: true }).first().click()
  await expect(page.locator('.track-box')).toBeVisible()
  await page.getByLabel('Perimeter Zones', { exact: true }).click()
  await page.getByText('New zone').click()
  await page.getByLabel('Zone name').fill('Test boundary')
  const canvas = page.getByLabel('Zone drawing area')
  for (const [x, y] of [
    [60, 60],
    [280, 60],
    [250, 210],
  ])
    await canvas.click({ position: { x, y } })
  await page.getByText('Undo').click()
  await page.getByText('Redo').click()
  await page.getByText('Save configuration').click()
  await expect(page.getByRole('button', { name: 'Test boundary' })).toBeVisible()
  await page.getByLabel('Vertex 1').press('ArrowRight')
  await expect(page.getByText('Unsaved')).toBeVisible()
  page.once('dialog', (d) => d.dismiss())
  await page.getByLabel('Reports', { exact: true }).click()
  await expect(page.getByText('Unsaved')).toBeVisible()
  await page.getByText('Save configuration').click()
  await expect(page.getByText('Unsaved')).toBeHidden()
  await page.reload()
  await page.getByText('Test boundary').click()
  await expect(page.getByLabel('Zone name')).toHaveValue('Test boundary')
})
test('keyboard palette, report download, role protection', async ({ page }) => {
  await demo(page, 'Auditor')
  await page.keyboard.press('Control+k')
  await page.getByPlaceholder('Pages, cameras or incidents').fill('Reports')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  const download = page.waitForEvent('download')
  await page.getByText('Export CSV').click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^matkavach-.*\.csv$/)
  expect(await readFile(await file.path(), 'utf8')).toContain('"MATKAVACH","MD0902","Simulated"')
  await page.goto('/dashboard/users')
  await expect(page.getByText('Access denied')).toBeVisible()
})
test('reduced motion, responsive screens and mobile navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  for (const width of [320, 375, 768, 1024, 1366, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width < 400 ? 680 : 900 })
    await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 680 })
  await page.getByLabel('Toggle menu').click()
  await page.getByText('Technology', { exact: true }).click()
  await page.getByText('Optical lens', { exact: false }).first().click()
  await expect(page.getByText('Focuses incoming light onto the sensor.')).toBeVisible()
  await demo(page)
  for (const route of [
    'live',
    'cameras',
    'zones',
    'incidents',
    'evidence',
    'analytics',
    'reports',
    'users',
    'audit-logs',
    'system-health',
    'settings',
  ]) {
    await page.getByLabel('Open navigation').click()
    await page.locator('nav a[href="/dashboard/' + route + '"]').click()
    await expect(page).toHaveURL(new RegExp(route + '$'))
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(
      true,
    )
  }
})
test('failed API does not enter demo', async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort())
  await page.goto('/dashboard')
  await expect(page.getByText('Service unavailable', { exact: true })).toBeVisible()
  await page.getByText('Retry').click()
  await expect(page.getByText('Demo · Simulated data')).toHaveCount(0)
  await page.goto('/login')
  await page.getByLabel('Email address').fill('test@example.test')
  await page.locator('input[type=password]').fill('test-only')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Service unavailable')
})
test('hero launches a demo and local media tracks stop on close', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const sample = document.createElement('canvas').captureStream()
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          document.body.dataset.media = 'started'
          const track = sample.getVideoTracks()[0],
            stop = track.stop.bind(track)
          track.stop = () => {
            stop()
            document.body.dataset.media = track.readyState
          }
          return sample
        },
      },
    })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Launch Demo' }).first().click()
  await page.getByLabel('Live Monitoring', { exact: true }).click()
  await expect(page.getByText('Preview webcam')).toBeVisible()
  expect(await page.locator('body').getAttribute('data-media')).toBeNull()
  await page.getByText('Preview webcam').click()
  await expect(page.locator('body')).toHaveAttribute('data-media', 'started')
  await page.getByText('Close webcam').click()
  await expect(page.locator('body')).toHaveAttribute('data-media', 'ended')
  await expect(page.locator('.feed-critical').first()).toHaveText('Critical')
  await page.getByText('3 × 3').click()
  await expect(page.locator('.feed')).toHaveCount(9)
  await page.getByText('Single', { exact: true }).click()
  await expect(page.locator('.feed')).toHaveCount(1)
  const snapshot = page.waitForEvent('download')
  await page.getByLabel('Save snapshot', { exact: true }).click()
  expect((await snapshot).suggestedFilename()).toMatch(/png$/)
})
test('live snapshot and session expiration via a stub API', async ({ page }) => {
  const urls: string[] = []
  page.on('request', (r) => urls.push(r.url()))
  await page.routeWebSocket('**/ws/alerts', (ws) => {
    ws.onMessage(() => {})
  })
  await page.route('**/api/**', async (r) => {
    const data = r.request().url().endsWith('/auth/me')
      ? {
          user: { id: 'operator', role: 'Security Officer', name: 'Test Officer', enabled: true },
          expires: Date.now() + 3200,
        }
      : {
          incidents: [],
          availability: [],
          users: [],
          zones: [],
          cameras: [],
          audit: [],
          evidence: [],
          health: { backend: true, engine: true },
          sync: Date.now(),
        }
    await r.fulfill({ json: data })
  })
  await page.goto('/dashboard')
  await expect(page.getByText('Live workspace')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Session expired' })).toBeVisible()
  expect(urls.some((u) => u.includes('/assets/World-'))).toBe(false)
})
test('WebGL failure uses the interactive fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
  })
  await page.goto('/')
  await expect(page.getByText('WebGL unavailable')).toBeAttached()
  await page.getByRole('link', { name: 'Technology' }).click()
  await page.getByRole('button', { name: 'Focus Optical lens' }).click()
  await expect(page.getByText('Focuses incoming light onto the sensor.')).toBeVisible()
})
test('administrator can create and disable a demo account, register a camera and audit changes', async ({
  page,
}) => {
  await demo(page)
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByLabel('Users and Roles', { exact: true }).click()
  await page.getByText('Create user').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name', { exact: true }).fill('Demo Reviewer')
  await dialog.getByLabel('Email', { exact: true }).fill('reviewer@example.test')
  await dialog.getByRole('combobox').selectOption('Auditor')
  await dialog.getByText('Save user').click()
  const row = page.getByRole('row').filter({ hasText: 'Demo Reviewer' })
  await expect(row).toContainText('Auditor')
  await row.getByText('Edit user').click()
  await dialog.getByText('Enabled').click()
  await dialog.getByText('Save user').click()
  await expect(row).toContainText('Disabled')
  await page.getByLabel('Cameras', { exact: true }).click()
  await page.getByText('Register camera').click()
  await dialog.getByLabel('Camera name').fill('North landing')
  await dialog.getByLabel('Site').fill('Central depot')
  await dialog.getByLabel('Zone assignment').fill('Hallway')
  await dialog.getByRole('combobox').selectOption('Maintenance')
  await dialog.getByText('Save camera').click()
  await expect(page.getByRole('article').filter({ hasText: 'North landing' })).toContainText(
    'Maintenance',
  )
  await page.getByLabel('Audit Logs', { exact: true }).click()
  await expect(page.locator('.list-item').first()).toContainText('Maintenance')
})

test('switching sites resets camera pagination and invalid filters', async ({ page }) => {
  await demo(page)
  const site = page.getByRole('combobox', { name: 'Site', exact: true })
  await page.getByLabel('Live Monitoring', { exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('.feed').first()).toContainText('CAM-05')
  await site.selectOption('Annex')
  await expect(page.locator('.feed')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled()

  await site.selectOption('Central depot')
  const area = page.getByRole('combobox', { name: 'Zone', exact: true })
  await area.selectOption('Hallway')
  await expect(page.locator('.feed')).toHaveCount(2)
  await site.selectOption('Annex')
  await expect(area).toHaveValue('All zones')
  await expect(page.locator('.feed')).toHaveCount(3)

  await page.getByLabel('Incidents', { exact: true }).click()
  const camera = page.getByRole('combobox', { name: 'Camera', exact: true })
  await camera.selectOption('CAM-07')
  await site.selectOption('Central depot')
  await expect(camera).toHaveValue('All cameras')
  await expect(page.locator('tbody tr').first()).toContainText('CAM-01')
})

test('a zone link opens the selected boundary and site changes preserve unsaved edits', async ({
  page,
}) => {
  await demo(page)
  await page.getByRole('link', { name: /East approach.*CAM-02.*High/ }).click()
  const name = page.getByLabel('Zone name')
  const site = page.getByRole('combobox', { name: 'Site', exact: true })
  await expect(name).toHaveValue('East approach')
  await expect(page.getByRole('combobox', { name: 'Camera' })).toHaveValue('CAM-02')
  await site.selectOption('Annex')
  await expect(name).toHaveValue('Outer fence')
  await name.fill('Unsaved perimeter')
  await site.selectOption('Central depot')
  await expect(page.getByText(/resume editing/)).toBeVisible()
  await site.selectOption('Annex')
  await expect(name).toHaveValue('Unsaved perimeter')
})

test('public identity, metadata and main navigation', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page).toHaveTitle(brand.name + ' | ' + brand.title)
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', brand.name)
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', brand.symbol)
  const manifest = await request.get('/manifest.webmanifest')
  expect(await manifest.json()).toMatchObject({
    name: brand.name,
    theme_color: brand.theme,
    icons: [{ src: brand.symbol }],
  })
  await expect(page.locator('footer [lang="hi"]')).toHaveText(brand.hindiName)
  for (const name of ['Architecture', 'Features', 'Dashboard', 'Overview']) {
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'location')
    await expect(page.locator('#' + name.toLowerCase())).toBeInViewport()
  }
  await page.getByRole('link', { name: 'Sign In', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Authorized Personnel Access' })).toBeVisible()
})
test('password visibility, recovery and reset using a stub API', async ({ page }) => {
  await page.route('**/api/auth/*', (r) => r.fulfill({ status: 204 }))
  await page.goto('/login')
  const password = page.getByLabel('Password', { exact: true })
  await page.getByLabel('Show password').click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByLabel('Hide password').click()
  await expect(password).toHaveAttribute('type', 'password')
  await page.getByText('Forgot password?').click()
  await page.getByLabel('Email address').fill('operator@example.test')
  await page.getByText('Send reset link').click()
  await expect(page.getByText(/a link is on its way/)).toBeVisible()
  await page.goto('/reset-password?token=stub')
  await password.fill('temporary-test-input')
  await page.getByText('Update password').click()
  await expect(page.getByText('Password updated.')).toBeVisible()
  await page.getByText('Back to sign in').click()
  await expect(page).toHaveURL(/login$/)
})
test('compact sidebar, analytics and print identity', async ({ page }) => {
  await demo(page)
  await page.getByLabel('Collapse sidebar').click()
  await expect(page.locator('.sidebar .brand i')).toBeVisible()
  await expect(page.locator('.sidebar .brand span')).toBeHidden()
  await page.getByLabel('Expand sidebar').click()
  await expect(page.locator('.sidebar .brand span')).toBeVisible()
  await page.getByLabel('Analytics', { exact: true }).click()
  for (const title of ['Mean response time', 'Mean resolution time']) {
    const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: title }) })
    await panel.getByText('Chart data').click()
    await expect(panel.locator('details')).toContainText(' min')
  }
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.report-identity')).toBeVisible()
  await expect(page.locator('.report-identity')).toContainText(brand.projectId)
})

test('successful API sign-in and logout using a stub session', async ({ page }) => {
  const requests: string[] = []
  await page.routeWebSocket('**/ws/alerts', (ws) => ws.onMessage(() => {}))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    requests.push(route.request().method() + ' ' + path)
    if (path.endsWith('/logout')) return route.fulfill({ status: 204 })
    if (path.includes('/auth/'))
      return route.fulfill({
        json: {
          user: { id: 'test', name: 'Test operator', role: 'Security Officer', enabled: true },
          expires: Date.now() + 60000,
        },
      })
    await route.fulfill({
      json: {
        incidents: [],
        availability: [],
        users: [],
        zones: [],
        cameras: [],
        audit: [],
        evidence: [],
        health: { backend: true, engine: true },
        sync: Date.now(),
      },
    })
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByLabel('Password', { exact: true })).toHaveAccessibleDescription(
    'Enter your password.',
  )
  await page.locator('input[type=email]').fill('operator@example.test')
  await page.getByLabel('Password', { exact: true }).fill('stub-input')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Live workspace')).toBeVisible()
  expect(requests).toContain('POST /api/auth/login')
  await page.getByLabel('Logout', { exact: true }).click()
  await page.getByText('Confirm logout').click()
  await expect(page).toHaveURL(/login$/)
  expect(requests).toContain('POST /api/auth/logout')
})

test('switches rendering quality without losing component selection', async ({ page }) => {
  await page.goto('/')
  const selector = page.getByLabel('Scene quality')
  await selector.selectOption('Low')
  await page.getByRole('link', { name: 'Technology' }).click()
  await page.getByRole('button', { name: 'Focus Optical lens' }).click()
  for (const level of ['Medium', 'High', 'Low']) {
    await selector.selectOption(level)
    await page.getByRole('link', { name: 'Technology' }).click()
    await expect(page.getByText('Focuses incoming light onto the sensor.')).toBeInViewport()
    if (level === 'Low') {
      await expect(page.locator('canvas')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Focus Optical lens' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    } else {
      await expect(page.locator('canvas')).toBeVisible()
      await expect(page.getByLabel('Focus component 02')).toHaveAttribute('aria-pressed', 'true')
    }
  }
})
