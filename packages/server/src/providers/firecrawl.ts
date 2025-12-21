import type { FirecrawlConfig, ForageResult } from '../types.js'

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

    const data = (await response.json()) as {
      success: boolean
      data?: { html?: string }
      error?: string
    }

    if (!data.success || !data.data?.html) {
      return {
        status: 'error',
        error: data.error || 'No HTML content returned',
        source: 'firecrawl',
        duration: Date.now() - start,
      }
    }

    const html = data.data.html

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
