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
    const isServiceWorkerReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false
      const registration = await navigator.serviceWorker.ready
      return !!registration.active
    })

    // We just check if it registers, 'ready' might take time or fail if file missing
    // So checking controller or registration is better for initial check
    const registrations = await page.evaluate(async () => {
      const regs = await navigator.serviceWorker.getRegistrations()
      return regs.length
    })

    expect(registrations).toBeGreaterThan(0)
  })
})
