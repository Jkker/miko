import type { FirecrawlConfig, ForageResult } from '../types.js'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/**
 * Firecrawl provider - uses firecrawl.dev API for web scraping
 */
export async function fetchFirecrawl(
  url: string,
  config: FirecrawlConfig,
  signal?: AbortSignal,
): Promise<ForageResult> {
  const start = Date.now()

  try {
    const endpoint = new URL('/v1/scrape', config.endpoint)

    const response = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        url,
        formats: ['html'],
        waitFor: 2000,
      }),
      signal,
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      return {
        status: 'error',
        error: `Firecrawl HTTP ${response.status}: ${text || response.statusText}`,
        source: 'firecrawl',
        duration: Date.now() - start,
      }
    }

    const raw: unknown = await response.json()
    let html: string | undefined
    let errMsg: string | undefined

    if (isObject(raw)) {
      const success = raw['success']
      const data = raw['data']
      const error = raw['error']

      if (typeof success === 'boolean' && success && isObject(data)) {
        const h = data['html']
        if (typeof h === 'string') html = h
      }

      if (typeof error === 'string') errMsg = error
    }

    if (!html) {
      return {
        status: 'error',
        error: errMsg || 'No HTML content returned',
        source: 'firecrawl',
        duration: Date.now() - start,
      }
    }

    if (html.length < 100) {
      return {
        status: 'error',
        error: 'Response too small',
        source: 'firecrawl',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      source: 'firecrawl',
      duration: Date.now() - start,
    }
  } catch (error) {
    return {
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      source: 'firecrawl',
      duration: Date.now() - start,
    }
  }
}
