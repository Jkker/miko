import type { BrowserlessConfig, ForageResult } from '../types.js'

const COMMON_HEADERS = {
  'Content-Type': 'application/json',
}

/**
 * Browserless provider - uses browserless.io or self-hosted browserless
 */
export async function fetchBrowserless(
  url: string,
  config: BrowserlessConfig,
  signal?: AbortSignal,
): Promise<ForageResult> {
  const start = Date.now()

  try {
    const endpoint = new URL('/content', config.endpoint)
    if (config.token) {
      endpoint.searchParams.set('token', config.token)
    }

    const response = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: COMMON_HEADERS,
      body: JSON.stringify({
        url,
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      }),
      signal,
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      return {
        status: 'error',
        error: `Browserless HTTP ${response.status}: ${text || response.statusText}`,
        source: 'browserless',
        duration: Date.now() - start,
      }
    }

    const html = await response.text()

    if (html.length < 100) {
      return {
        status: 'error',
        error: 'Response too small',
        source: 'browserless',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      source: 'browserless',
      duration: Date.now() - start,
    }
  } catch (error) {
    return {
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      source: 'browserless',
      duration: Date.now() - start,
    }
  }
}
