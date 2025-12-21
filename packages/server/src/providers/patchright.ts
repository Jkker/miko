import type { ForageResult } from '../types.js'
import type { Browser, Page } from 'patchright'
import { chromium } from 'patchright'

// Browser instance - launched at startup and kept running
let browser: Browser | null = null

/**
 * Launch the browser instance (call on server startup)
 */
export async function launchBrowser(): Promise<void> {
  if (!browser) {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    })
  }
}

/**
 * Patchright provider - uses headless browser for JS-rendered content
 */
export async function fetchPatchright(url: string, signal?: AbortSignal): Promise<ForageResult> {
  const start = Date.now()
  let page: Page | null = null

  try {
    if (!browser) {
      throw new Error('Browser not launched')
    }
    page = await browser.newPage()

    // Handle abort signal
    if (signal) {
      signal.addEventListener('abort', () => {
        page?.close().catch(() => {})
      })
    }

    // Navigate to the page
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    })

    // Wait for hydration
    await page.waitForTimeout(2000)

    const html = await page.content()
    await page.close()
    page = null

    if (html.length < 100) {
      return {
        status: 'error',
        error: 'Response too small',
        source: 'patchright',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      source: 'patchright',
      duration: Date.now() - start,
    }
  } catch (error) {
    if (page) {
      try {
        await page.close()
      } catch {
        // Ignore close errors
      }
    }

    return {
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      source: 'patchright',
      duration: Date.now() - start,
    }
  }
}

/**
 * Cleanup browser instance (call on server shutdown)
 */
export async function closeBrowser(): Promise<void> {
  if (browser) {
    try {
      await browser.close()
    } catch {
      // Ignore close errors
    }
    browser = null
  }
}
