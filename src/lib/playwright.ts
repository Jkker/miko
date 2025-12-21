import playwright, { launch } from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

const MAX_RETRIES = 3
const RATE_LIMIT_BACKOFF = 20000 // 20s backoff for 3/min limit

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Attempt to find and connect to an existing session, or launch a new one.
 * Reusing sessions helps avoid the "3 new instances per minute" limit.
 */
async function getBrowser() {
  const sessions = await playwright.sessions(env.PLAYWRIGHT)
  console.log(`[playwright] Active sessions: ${sessions.length}`)

  // Try to connect to the most recent active session
  for (const session of sessions) {
    try {
      console.log(`[playwright] Attempting to connect to existing session: ${session.sessionId}`)
      const browser = await playwright.connect(env.PLAYWRIGHT, session.sessionId)
      return { browser, isNew: false }
    } catch (err) {
      console.warn(`[playwright] Failed to connect to session ${session.sessionId}:`, err)
    }
  }

  // If no sessions or connection failed, launch new
  console.log(`[playwright] No usable sessions. Launching new browser.`)
  const browser = await launch(env.PLAYWRIGHT, { keep_alive: 600000 })
  return { browser, isNew: true }
}

/**
 * Terminate all active sessions to "clean up" if we are hitting limits or stuck.
 */
async function cleanupSessions() {
  const sessions = await playwright.sessions(env.PLAYWRIGHT)
  console.log(`[playwright] Cleaning up ${sessions.length} sessions`)
  for (const session of sessions) {
    try {
      const browser = await playwright.connect(env.PLAYWRIGHT, session.sessionId)
      await browser.close()
    } catch (err) {
      console.warn(`[playwright] Cleanup failed for session ${session.sessionId}`)
    }
  }
}

export const playwrightForage = createServerFn({ method: 'POST' })
  .inputValidator((url: string) => url)
  .handler(async ({ data: url }) => {
    let lastError: any = null

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      let browserInstance: any = null
      try {
        console.log(`[playwright] Acquisition attempt ${attempt + 1}`)
        const limits = await playwright.limits(env.PLAYWRIGHT)

        // If we hit the instance-per-minute limit, we should wait or cleanup
        if (limits.allowedBrowserAcquisitions === 0) {
          console.warn(`[playwright] Instance acquisition limit reached. Cleanup scheduled.`)
          await cleanupSessions()
          await sleep(5000) // Small grace after cleanup
        }

        const { browser, isNew } = await getBrowser()
        browserInstance = browser

        const page = await browser.newPage()
        try {
          console.log(`[playwright] Navigating to ${url} (${isNew ? 'new' : 'reused'} session)`)
          await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
          await page.waitForTimeout(2000)

          const html = await page.content()
          console.log(`[playwright] Success (${html.length} chars)`)

          await page.close()
          // We do NOT close the browser if we want to keep it alive for the next request
          return html
        } finally {
          if (!page.isClosed()) await page.close()
        }
      } catch (err: any) {
        lastError = err
        console.error(`[playwright] Attempt ${attempt + 1} failed:`, err.message)

        // Close browser on error to be safe
        if (browserInstance) {
          try {
            await browserInstance.close()
          } catch {}
        }

        if (err.message?.includes('429') || err.message?.includes('limit')) {
          console.log(`[playwright] Rate limit hit. Backing off ${RATE_LIMIT_BACKOFF}ms...`)
          await sleep(RATE_LIMIT_BACKOFF)
          continue
        }

        throw err
      }
    }

    throw lastError || new Error('Failed to fetch content after multiple attempts')
  })
