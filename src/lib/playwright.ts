import * as playwright from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

function hasMessageAndCode(x: unknown): x is { message?: string; code?: number } {
  return typeof x === 'object' && x !== null && ('message' in x || 'code' in x)
}

function extractErrorInfo(err: unknown): { message?: string; code?: number } {
  if (hasMessageAndCode(err)) {
    return {
      message: typeof err.message === 'string' ? err.message : undefined,
      code: typeof err.code === 'number' ? err.code : undefined,
    }
  }
  return {}
}

function hasSessionId(x: unknown): x is { sessionId?: string } {
  return typeof x === 'object' && x !== null && 'sessionId' in x
}

function hasNewPage(
  x: unknown,
): x is { newPage: () => Promise<unknown>; close?: () => Promise<void> } {
  return typeof x === 'object' && x !== null && 'newPage' in x
}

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
async function getBrowser(): Promise<{ browser: unknown; isNew: boolean }> {
  let sessions: Array<{ sessionId?: string }> = []
  const endpoint = env.PLAYWRIGHT
  if (!endpoint) {
    console.log('[playwright] PLAYWRIGHT endpoint not configured')
  } else {
    try {
      const raw = await playwright.sessions(endpoint)
      if (Array.isArray(raw)) {
        sessions = raw.map((s) => {
          if (hasSessionId(s) && typeof s.sessionId === 'string') {
            return { sessionId: s.sessionId }
          }
          return { sessionId: undefined }
        })
      }
    } catch (err: unknown) {
      const e = extractErrorInfo(err)
      if (e.message?.includes('Not implemented') || e.code === 405) {
        console.log('[playwright] sessions() not implemented in this environment')
      } else {
        console.warn('[playwright] Failed to list sessions:', err)
      }
    }
  }

  for (const session of sessions) {
    try {
      if (!endpoint) break
      if (typeof session.sessionId !== 'string') continue
      const browser = await playwright.connect(endpoint, session.sessionId)
      return { browser: browser as unknown, isNew: false }
    } catch {
      // Continue
    }
  }
  try {
    if (!endpoint) throw new Error('No playwright endpoint')
    const limits = await playwright.limits(endpoint)
    if (limits.allowedBrowserAcquisitions > 0) {
      const browser = await playwright.launch(endpoint, { keep_alive: 600000 })
      return { browser, isNew: true }
    }
  } catch (err: unknown) {
    const e = extractErrorInfo(err)
    if (e.message?.includes('Not implemented') || e.code === 405) {
      console.log('[playwright] limits() not implemented, attempting launch anyway')
      if (!endpoint) throw err
      const browser = await playwright.launch(endpoint, { keep_alive: 600000 })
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
    } catch (err: unknown) {
      const e = extractErrorInfo(err)
      directFetchInfo = `Direct fetch error: ${e.message || String(err)}.`
      console.error('[server-fetch]', err)
    }

    // 2. Fallback to Playwright
    type PlaywrightPage = {
      setExtraHTTPHeaders: (h: Record<string, string>) => Promise<void>
      goto: (u: string, opts?: unknown) => Promise<void>
      waitForTimeout: (n: number) => Promise<void>
      content: () => Promise<string>
      close: () => Promise<void>
      isClosed?: () => boolean
    }

    type PlaywrightBrowser = { newPage: () => Promise<PlaywrightPage>; close?: () => Promise<void> }
    let browserInstance: PlaywrightBrowser | null = null
    try {
      try {
        const endpoint = env.PLAYWRIGHT
        if (!endpoint) throw new Error('No playwright endpoint')
        const limits = await playwright.limits(endpoint)
        if (limits.allowedBrowserAcquisitions === 0 && limits.activeSessions.length === 0) {
          return {
            status: 'rate-limited',
            retryAfter: (limits.timeUntilNextAllowedBrowserAcquisition || 20000) + 2000,
            message: 'Cloudflare: All browsers busy and rate limit reached for new ones.',
          }
        }
      } catch (err: unknown) {
        const e = extractErrorInfo(err)
        if (e.message?.includes('Not implemented') || e.code === 405) {
          console.log('[playwright] limits() not implemented, skipping pre-check')
        } else {
          throw err
        }
      }

      const { browser } = await getBrowser()
      if (!hasNewPage(browser)) throw new Error('No browser available')
      browserInstance = browser

      const page = await browserInstance.newPage()
      await page.setExtraHTTPHeaders(COMMON_HEADERS)

      try {
        console.log(`[playwright] Navigating: ${url}`)
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.waitForTimeout(3000) // Wait for hydration

        const html = await page.content()
        try {
          await page.close()
        } catch {}
        return { status: 'success', html, source: 'playwright' }
      } finally {
        try {
          await page.close()
        } catch {}
      }
    } catch (err: unknown) {
      const e = extractErrorInfo(err)
      const errMsg = e.message || String(err)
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
