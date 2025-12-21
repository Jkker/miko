import playwright, { launch } from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

/**
 * Result of a playwright forage attempt
 */
export type PlaywrightForageResult =
  | { status: 'success'; html: string }
  | { status: 'rate-limited'; retryAfter: number; message: string }
  | { status: 'error'; message: string }

/**
 * Attempt to find and connect to an existing session, or launch a new one.
 * Reusing sessions helps avoid the "3 new instances per minute" limit.
 */
async function getBrowser() {
  try {
    const sessions = await playwright.sessions(env.PLAYWRIGHT)

    // Try to connect to the most recent active session
    for (const session of sessions) {
      try {
        const browser = await playwright.connect(env.PLAYWRIGHT, session.sessionId)
        return { browser, isNew: false }
      } catch {
        // Continue to next session
      }
    }
  } catch (err) {
    console.warn(`[playwright] Failed to list sessions:`, err)
  }

  // If no sessions or connection failed, launch new
  const browser = await launch(env.PLAYWRIGHT, { keep_alive: 600000 })
  return { browser, isNew: true }
}

/**
 * Terminate all active sessions to "clean up" if we are hitting limits or stuck.
 */
async function cleanupSessions() {
  try {
    const sessions = await playwright.sessions(env.PLAYWRIGHT)
    for (const session of sessions) {
      try {
        const browser = await playwright.connect(env.PLAYWRIGHT, session.sessionId)
        await browser.close()
      } catch {
        // Ignore individual failures
      }
    }
  } catch (err) {
    console.error(`[playwright] Cleanup failed:`, err)
  }
}

export const playwrightForage = createServerFn({ method: 'POST' })
  .inputValidator((url: string) => url)
  .handler(async ({ data: url }): Promise<PlaywrightForageResult> => {
    let browserInstance: any = null
    try {
      // Check limits first
      const limits = await playwright.limits(env.PLAYWRIGHT)

      // If we hit the instance-per-minute limit and no sessions are reusable
      if (limits.allowedBrowserAcquisitions === 0 && limits.activeSessions.length === 0) {
        return {
          status: 'rate-limited',
          retryAfter: limits.timeUntilNextAllowedBrowserAcquisition || 20000,
          message: 'Cloudflare rate limit: No new browser instances allowed right now.',
        }
      }

      // If concurrency is maxed out, try a quick cleanup
      if (limits.activeSessions.length >= 3 && limits.allowedBrowserAcquisitions === 0) {
        console.warn(`[playwright] Max concurrency reached. Cleaning up sessions.`)
        await cleanupSessions()
      }

      const { browser } = await getBrowser()
      browserInstance = browser

      const page = await browser.newPage()

      // Make it look more like a real browser
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      })

      try {
        // Try navigation with some tolerance
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })

        // Wait for it to settle more naturally
        try {
          await page.waitForLoadState('networkidle', { timeout: 10000 })
        } catch {
          // Ignore networkidle timeout, we might have content anyway
        }

        // Specific wait for GitHub/SPA-like sites
        await page.waitForTimeout(3000)

        const html = await page.content()
        await page.close()
        return { status: 'success', html }
      } finally {
        try {
          if (!page.isClosed()) await page.close()
        } catch {}
      }
    } catch (err: any) {
      const errMsg = err.message || String(err)
      console.error(`[playwright] Failed:`, errMsg)

      if (browserInstance) {
        try {
          await browserInstance.close()
        } catch {}
      }

      if (
        errMsg.includes('429') ||
        errMsg.includes('limit') ||
        errMsg.includes('Too Many Requests')
      ) {
        return {
          status: 'rate-limited',
          retryAfter: 20000,
          message: 'Rate limit hit during browser acquisition.',
        }
      }

      return { status: 'error', message: errMsg }
    }
  })
