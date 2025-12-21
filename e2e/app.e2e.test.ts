import { test, expect } from '@playwright/test'

test.describe('Miko PWA App', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should display homepage with title', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('miko')
  })

  test('should have Add button that navigates to ingest page', async ({ page }) => {
    await page.click('text=Add')
    await expect(page).toHaveURL(/\/ingest/)
    await expect(page.locator('h2')).toContainText('Add Content')
  })

  test('should display empty state on homepage when no items', async ({ page }) => {
    await expect(page.locator('text=No items saved yet')).toBeVisible()
  })

  test('should have search input on homepage', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search"]')
    await expect(searchInput).toBeVisible()
  })

  test('should have sort dropdown on homepage', async ({ page }) => {
    const sortSelect = page.locator('select')
    await expect(sortSelect).toBeVisible()
    await expect(sortSelect).toHaveValue('date-desc')
  })

  test('should have settings button that navigates to settings page', async ({ page }) => {
    await page.click('[title="Settings"]')
    await expect(page).toHaveURL(/\/settings/)
    await expect(page.locator('h1')).toContainText('Server Settings')
  })
})

test.describe('Ingest Page', () => {
  test('should display manual URL input form when navigating to /ingest', async ({ page }) => {
    await page.goto('/ingest')
    await expect(page.locator('h2')).toContainText('Add Content')
    await expect(page.locator('input[placeholder*="example.com"]')).toBeVisible()
    await expect(page.locator('button:has-text("Save Content")')).toBeVisible()
  })

  test('should handle URL without protocol', async ({ page }) => {
    await page.goto('/ingest')

    // Enter URL without protocol
    await page.fill('input[placeholder*="example.com"]', 'example.com')
    await page.click('button:has-text("Save Content")')

    // Should navigate to ingest with normalized URL
    await expect(page).toHaveURL(/url=https/)
  })

  test('should show error for invalid URL', async ({ page }) => {
    await page.goto('/ingest')

    // Enter invalid URL
    await page.fill('input[placeholder*="example.com"]', 'not a valid url')
    await page.click('button:has-text("Save Content")')

    // Should show error toast
    await expect(page.locator('text=Invalid URL')).toBeVisible()
  })

  test('should have Go Home button', async ({ page }) => {
    await page.goto('/ingest')
    const goHomeButton = page.locator('a:has-text("Go Home")')
    await expect(goHomeButton).toBeVisible()
    await goHomeButton.click()
    await expect(page).toHaveURL('/')
  })

  test('should ingest content and show it on homepage', async ({ page }) => {
    // 1. Go to ingest page with a direct URL (using a data URL to be fast and reliable)
    const testTitle = 'Test Content ' + Date.now()
    const testText = 'This is some test content that should be saved.'
    await page.goto(
      `/ingest?text=${encodeURIComponent(testText)}&title=${encodeURIComponent(testTitle)}`,
    )

    // 2. Wait for content to be "saved" (it happens automatically in this route if text/title provided)
    await expect(page.locator('h1')).toContainText(testTitle)

    // 3. Go back home
    await page.click('text=Back') // Click Back button to go home
    await expect(page).toHaveURL('/')

    // 4. Verify item is in the list
    await expect(page.locator('text=No items saved yet')).not.toBeVisible()
    await expect(page.locator('h2', { hasText: testTitle })).toBeVisible()
  })
})

test.describe('Settings Page', () => {
  test('should display server settings page', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.locator('h1')).toContainText('Server Settings')
  })

  test('should show default local server', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.locator('text=Local Server')).toBeVisible()
    await expect(page.locator('text=localhost:3001')).toBeVisible()
  })

  test('should allow adding a new server', async ({ page }) => {
    await page.goto('/settings')

    await page.fill('input[placeholder="Server name"]', 'Test Server')
    await page.fill('input[placeholder*="localhost"]', 'http://example.com:8080')
    await page.click('button:has-text("Add Server")')

    await expect(page.locator('text=Test Server')).toBeVisible()
    await expect(page.locator('text=Server added')).toBeVisible()
  })
})

test.describe('PWA Manifest', () => {
  test('should have valid manifest.webmanifest', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest')
    expect(response.status()).toBe(200)

    const manifest = await response.json()
    expect(manifest.name).toBe('miko')
    expect(manifest.short_name).toBe('miko')
    expect(manifest.start_url).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons).toBeDefined()
    expect(manifest.icons.length).toBeGreaterThan(0)
  })

  test('should have favicon icons', async ({ request }) => {
    const pngResponse = await request.get('/favicon.png')
    expect(pngResponse.status()).toBe(200)

    const webpResponse = await request.get('/favicon.webp')
    expect(webpResponse.status()).toBe(200)

    const icoResponse = await request.get('/favicon.ico')
    expect(icoResponse.status()).toBe(200)
  })
})

test.describe('URL Normalization', () => {
  test('should accept URL with https protocol', async ({ page }) => {
    await page.goto('/ingest?url=https://example.com')
    // Should not show error
    await expect(page.locator('text=Invalid URL')).not.toBeVisible()
  })

  test('should handle URL parameter without protocol', async ({ page }) => {
    // This will be normalized by the app
    await page.goto('/ingest')
    await page.fill('input[placeholder*="example.com"]', 'github.com')
    await page.click('button:has-text("Save Content")')

    // URL should be normalized
    await expect(page).toHaveURL(/url=https%3A%2F%2Fgithub\.com/)
  })
})
