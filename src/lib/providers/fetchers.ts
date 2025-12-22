/**
 * Client-side provider implementations for fetching content
 */

import type { ProviderConfig, ForageProviderResult } from './types'
import { playwrightForage } from '../playwright'
import { extractVideoMetadata } from '../video-extract'

const COMMON_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
}

// Response types for API providers
interface PatchrightResponse {
  status: 'success' | 'rate-limited' | 'error'
  html?: string
  error?: string
  retryAfter?: number
}

interface FirecrawlResponse {
  success: boolean
  data?: { html?: string }
  error?: string
}

/**
 * Direct fetch from client (subject to CORS)
 */
async function fetchDirect(url: string, signal?: AbortSignal): Promise<ForageProviderResult> {
  const start = Date.now()
  try {
    const res = await fetch(url, {
      headers: COMMON_HEADERS,
      signal,
      mode: 'cors',
    })

    if (!res.ok) {
      return {
        status: 'error',
        error: `HTTP ${res.status}: ${res.statusText}`,
        providerId: 'direct',
        duration: Date.now() - start,
      }
    }

    const html = await res.text()

    // Check for challenge pages
    const isChallenged =
      html.includes('id="challenge-running"') ||
      html.includes('id="challenge-error-title"') ||
      html.includes('cf-challenge')

    if (html.length < 100 || isChallenged) {
      return {
        status: 'error',
        error: isChallenged ? 'Challenge page detected' : 'Response too small',
        providerId: 'direct',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      providerId: 'direct',
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    // CORS errors are expected for most sites
    if (message.includes('CORS') || message.includes('Failed to fetch')) {
      return {
        status: 'error',
        error: 'CORS blocked',
        providerId: 'direct',
        duration: Date.now() - start,
      }
    }
    return {
      status: 'error',
      error: message,
      providerId: 'direct',
      duration: Date.now() - start,
    }
  }
}

/**
 * Cloudflare Browser Rendering (via server function)
 */
async function fetchCloudflare(
  url: string,
  _config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()
  try {
    const result = await playwrightForage({ data: url, signal })

    if (result.status === 'success') {
      return {
        status: 'success',
        html: result.html,
        providerId: 'cloudflare',
        duration: Date.now() - start,
      }
    }

    if (result.status === 'rate-limited') {
      return {
        status: 'rate-limited',
        error: result.message,
        retryAfter: result.retryAfter,
        providerId: 'cloudflare',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'error',
      error: result.message,
      providerId: 'cloudflare',
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: 'cloudflare',
      duration: Date.now() - start,
    }
  }
}

/**
 * Self-hosted Patchright server
 */
async function fetchPatchright(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()
  const endpoint = config.endpoint || 'http://localhost:3001'

  try {
    const res = await fetch(`${endpoint}/api/forage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({ url }),
      signal,
    })

    const data: PatchrightResponse = await res.json()

    if (data.status === 'success') {
      return {
        status: 'success',
        html: data.html,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    if (res.status === 429 || data.status === 'rate-limited') {
      return {
        status: 'rate-limited',
        error: data.error || 'Rate limited',
        retryAfter: data.retryAfter || 30000,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    return {
      status: 'error',
      error: data.error || 'Unknown error',
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * Browserless.io API
 */
async function fetchBrowserless(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()
  const endpoint = config.endpoint || 'https://chrome.browserless.io'

  try {
    const res = await fetch(`${endpoint}/content?token=${config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        waitFor: 3000,
      }),
      signal,
    })

    if (!res.ok) {
      if (res.status === 429) {
        return {
          status: 'rate-limited',
          error: 'Browserless rate limit',
          retryAfter: 60000,
          providerId: config.id,
          duration: Date.now() - start,
        }
      }
      return {
        status: 'error',
        error: `Browserless error: ${res.status}`,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    const html = await res.text()
    return {
      status: 'success',
      html,
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * Firecrawl API
 */
async function fetchFirecrawl(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()
  const endpoint = config.endpoint || 'https://api.firecrawl.dev'

  try {
    const res = await fetch(`${endpoint}/v1/scrape`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        url,
        formats: ['html'],
      }),
      signal,
    })

    if (!res.ok) {
      if (res.status === 429) {
        return {
          status: 'rate-limited',
          error: 'Firecrawl rate limit',
          retryAfter: 60000,
          providerId: config.id,
          duration: Date.now() - start,
        }
      }
      return {
        status: 'error',
        error: `Firecrawl error: ${res.status}`,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    const data: FirecrawlResponse = await res.json()
    if (data.success && data.data?.html) {
      return {
        status: 'success',
        html: data.data.html,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    return {
      status: 'error',
      error: data.error || 'No HTML returned',
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * CORS proxy fetch
 */
async function fetchCorsProxy(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()
  const proxyUrl = config.endpoint || 'https://corsproxy.io/?url='
  const targetUrl = `${proxyUrl}${encodeURIComponent(url)}`

  try {
    const res = await fetch(targetUrl, {
      headers: COMMON_HEADERS,
      signal,
    })

    if (!res.ok) {
      return {
        status: 'error',
        error: `Proxy error: ${res.status}`,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    const html = await res.text()

    // Check for challenge pages
    const isChallenged = html.includes('id="challenge-running"') || html.includes('cf-challenge')

    if (html.length < 100 || isChallenged) {
      return {
        status: 'error',
        error: isChallenged ? 'Challenge page detected' : 'Response too small',
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * yt-dlp / Video extraction (using youtubei.js in CF Workers)
 * Primary: Built-in server function using youtubei.js
 * Fallback: External yt-dlp server if endpoint configured
 */
async function fetchYtDlp(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  const start = Date.now()

  // If endpoint is configured, use external server (fallback)
  if (config.endpoint) {
    return fetchExternalYtDlp(url, config, signal, start)
  }

  // Use built-in video extraction (primary method)
  try {
    console.log(`[yt-dlp] Extracting via built-in youtubei.js: ${url}`)
    const result = await extractVideoMetadata({ data: { url, extractSubtitles: true }, signal })

    if (result.status === 'success' && result.html) {
      return {
        status: 'success',
        html: result.html,
        providerId: config.id,
        duration: Date.now() - start,
        metadata: result.subtitles
          ? {
              subtitles: result.subtitles,
            }
          : undefined,
      }
    }

    return {
      status: 'error',
      error: result.error || 'Video extraction failed',
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * Fallback: External yt-dlp server
 */
async function fetchExternalYtDlp(
  url: string,
  config: ProviderConfig,
  signal: AbortSignal | undefined,
  start: number,
): Promise<ForageProviderResult> {
  const endpoint = config.endpoint!

  try {
    const res = await fetch(`${endpoint}/api/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        url,
        extractSubtitles: true,
      }),
      signal,
    })

    if (!res.ok) {
      if (res.status === 429) {
        return {
          status: 'rate-limited',
          error: 'yt-dlp rate limit',
          retryAfter: 60000,
          providerId: config.id,
          duration: Date.now() - start,
        }
      }
      return {
        status: 'error',
        error: `yt-dlp error: ${res.status}`,
        providerId: config.id,
        duration: Date.now() - start,
      }
    }

    const data: {
      success?: boolean
      html?: string
      error?: string
      subtitles?: {
        plaintext: string
        timestamped: string
      }
    } = await res.json()

    if (data.success && data.html) {
      return {
        status: 'success',
        html: data.html,
        providerId: config.id,
        duration: Date.now() - start,
        metadata: data.subtitles
          ? {
              subtitles: data.subtitles,
            }
          : undefined,
      }
    }

    return {
      status: 'error',
      error: data.error || 'No HTML returned',
      providerId: config.id,
      duration: Date.now() - start,
    }
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: config.id,
      duration: Date.now() - start,
    }
  }
}

/**
 * Execute a provider fetch based on its type
 */
export async function executeProvider(
  url: string,
  config: ProviderConfig,
  signal?: AbortSignal,
): Promise<ForageProviderResult> {
  switch (config.type) {
    case 'direct':
      return fetchDirect(url, signal)
    case 'cloudflare':
      return fetchCloudflare(url, config, signal)
    case 'patchright':
      return fetchPatchright(url, config, signal)
    case 'browserless':
      return fetchBrowserless(url, config, signal)
    case 'firecrawl':
      return fetchFirecrawl(url, config, signal)
    case 'cors-proxy':
      return fetchCorsProxy(url, config, signal)
    case 'yt-dlp':
      return fetchYtDlp(url, config, signal)
    default: {
      // Exhaustive check - this should never happen
      const _exhaustiveCheck: never = config.type
      return {
        status: 'error',
        error: `Unknown provider type: ${String(_exhaustiveCheck)}`,
        providerId: config.id,
        duration: 0,
      }
    }
  }
}
