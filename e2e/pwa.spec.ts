import { test, expect } from '@playwright/test'

test.describe('PWA', () => {
  test('should satisfy PWA requirements', async ({ page, baseURL }) => {
    // 1. Check if manifest exists
    const manifestResponse = await page.request.get(`${baseURL}/manifest.webmanifest`)
    expect(manifestResponse.status()).toBe(200)
    const manifest = await manifestResponse.json()
    expect(manifest.name).toBe('miko')
    expect(manifest.start_url).toBe('/')

    // 2. Check Service Worker registration
    await page.goto('/')

    // Wait for Service Worker to be ready
    const registrations = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 0
      const regs = await navigator.serviceWorker.getRegistrations()
      return regs.length
    })

    expect(registrations).toBeGreaterThan(0)
  })
})
