import playwright, { launch } from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

/**
 * Result of a playwright forage attempt
 */
export type PlaywrightForageResult =
  | { status: 'success'; html: string; source: 'direct' | 'playwright' }
  | { status: 'rate-limited'; retryAfter: number; message: string }
  | { status: 'error'; message: string }

const COMMON_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
}

/**
 * Attempt to find and connect to an existing session, or launch a new one.
 */
async function getBrowser() {
  let sessions: any[] = []
  try {
    sessions = await playwright.sessions(env.PLAYWRIGHT)
  } catch (err: any) {
    if (err.message?.includes('Not implemented') || err.code === 405) {
      console.log('[playwright] sessions() not implemented in this environment')
    } else {
      console.warn(`[playwright] Failed to list sessions:`, err)
    }
  }

  for (const session of sessions) {
    try {
      const browser = await playwright.connect(env.PLAYWRIGHT, session.sessionId)
      return { browser, isNew: false }
    } catch {
      // Continue
    }
  }

  try {
    const limits = await playwright.limits(env.PLAYWRIGHT)
    if (limits.allowedBrowserAcquisitions > 0) {
      const browser = await launch(env.PLAYWRIGHT, { keep_alive: 600000 })
      return { browser, isNew: true }
    }
  } catch (err: any) {
    if (err.message?.includes('Not implemented') || err.code === 405) {
      console.log('[playwright] limits() not implemented, attempting launch anyway')
      const browser = await launch(env.PLAYWRIGHT, { keep_alive: 600000 })
      return { browser, isNew: true }
    }
    throw err
  }

  throw new Error('RATE_LIMIT_EXHAUSTED')
}

export const playwrightForage = createServerFn({ method: 'POST' })
  .inputValidator((url: string) => url)
  .handler(async ({ data: url }): Promise<PlaywrightForageResult> => {
    let directFetchInfo = ''

    // 1. Try DIRECT fetch from Worker first.
    try {
      console.log(`[server-fetch] Trying direct request for: ${url}`)
      const res = await fetch(url, {
        headers: {
          ...COMMON_HEADERS,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        },
        redirect: 'follow',
      })

      if (res.ok) {
        const html = await res.text()
        // Very permissive: if we get any HTML, try it.
        // Cloudflare challenge pages are usually very distinct.
        const isChallenged =
          html.includes('id="challenge-running"') ||
          html.includes('id="challenge-error-title"') ||
          html.includes('cf-challenge')

        if (html.length > 100 && !isChallenged) {
          console.log(`[server-fetch] Direct success: ${html.length} chars`)
          return { status: 'success', html, source: 'direct' }
        }
        directFetchInfo = `Direct fetch returned ${html.length} chars${isChallenged ? ' (detected challenge)' : ' (too small)'}.`
        console.warn(`[server-fetch] ${directFetchInfo} Falling back to Playwright.`)
      } else {
        directFetchInfo = `Direct fetch failed with status: ${res.status}.`
        console.warn(`[server-fetch] ${directFetchInfo} Falling back to Playwright.`)
      }
    } catch (err: any) {
      directFetchInfo = `Direct fetch error: ${err.message || String(err)}.`
      console.error(`[server-fetch]`, err)
    }

    // 2. Fallback to Playwright
    let browserInstance: any = null
    try {
      try {
        const limits = await playwright.limits(env.PLAYWRIGHT)
        if (limits.allowedBrowserAcquisitions === 0 && limits.activeSessions.length === 0) {
          return {
            status: 'rate-limited',
            retryAfter: (limits.timeUntilNextAllowedBrowserAcquisition || 20000) + 2000,
            message: 'Cloudflare: All browsers busy and rate limit reached for new ones.',
          }
        }
      } catch (err: any) {
        if (err.message?.includes('Not implemented') || err.code === 405) {
          console.log('[playwright] limits() not implemented, skipping pre-check')
        } else {
          throw err
        }
      }

      const { browser } = await getBrowser()
      browserInstance = browser

      const page = await browserInstance.newPage()
      await page.setExtraHTTPHeaders(COMMON_HEADERS)

      try {
        console.log(`[playwright] Navigating: ${url}`)
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.waitForTimeout(3000) // Wait for hydration

        const html = await page.content()
        await page.close()
        return { status: 'success', html, source: 'playwright' }
      } finally {
        try {
          if (!page.isClosed()) await page.close()
        } catch {}
      }
    } catch (err: any) {
      const errMsg = err.message || String(err)
      console.error(`[playwright] Failed at ${url}:`, errMsg)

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
          retryAfter: 30000,
          message: `Rate limit hit during browser operation: ${errMsg}`,
        }
      }

      return {
        status: 'error',
        message: `Both failed. ${directFetchInfo} Playwright failed: ${errMsg}`,
      }
    }
  })
