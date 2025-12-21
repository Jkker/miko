import type { ForageResult } from '../types.js'

// Types for Patchright (Playwright-compatible API)
interface PatchrightBrowser {
  newPage(): Promise<PatchrightPage>
  close(): Promise<void>
}

interface PatchrightPage {
  setExtraHTTPHeaders(headers: Record<string, string>): Promise<void>
  goto(url: string, options?: { waitUntil?: string; timeout?: number }): Promise<void>
  waitForTimeout(ms: number): Promise<void>
  content(): Promise<string>
  close(): Promise<void>
}

interface PatchrightModule {
  chromium: {
    launch(options?: { headless?: boolean; args?: string[] }): Promise<PatchrightBrowser>
  }
}

// Lazy-load patchright to avoid issues when not installed
let patchrightModule: PatchrightModule | null = null

async function getPatchright(): Promise<PatchrightModule> {
  if (!patchrightModule) {
    patchrightModule = (await import('patchright')) as unknown as PatchrightModule
  }
  return patchrightModule
}

const COMMON_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
}

// Browser instance pool for reuse
let browserInstance: PatchrightBrowser | null = null
let browserLastUsed = 0
let browserLock: Promise<void> = Promise.resolve()
const BROWSER_IDLE_TIMEOUT = 5 * 60 * 1000 // 5 minutes

/**
 * Get or create a browser instance with proper locking
 */
async function getBrowser(): Promise<PatchrightBrowser> {
  // Wait for any pending browser operations
  await browserLock

  let lockResolve: () => void = () => {}
  browserLock = new Promise<void>((resolve) => {
    lockResolve = resolve
  })

  try {
    const patchright = await getPatchright()

    // Close idle browser
    if (browserInstance && Date.now() - browserLastUsed > BROWSER_IDLE_TIMEOUT) {
      try {
        await browserInstance.close()
      } catch {
        // Ignore close errors
      }
      browserInstance = null
    }

    if (!browserInstance) {
      browserInstance = await patchright.chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      })
    }

    browserLastUsed = Date.now()
    return browserInstance
  } finally {
    lockResolve()
  }
}

/**
 * Patchright provider - uses headless browser for JS-rendered content
 */
export async function fetchPatchright(url: string, signal?: AbortSignal): Promise<ForageResult> {
  const start = Date.now()
  let page: PatchrightPage | null = null

  try {
    const browser = await getBrowser()
    page = await browser.newPage()

    // Set headers
    await page.setExtraHTTPHeaders(COMMON_HEADERS)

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
  if (browserInstance) {
    try {
      await browserInstance.close()
    } catch {
      // Ignore close errors
    }
    browserInstance = null
  }
}
