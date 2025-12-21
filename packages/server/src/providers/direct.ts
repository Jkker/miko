import type { ForageResult } from '../types.js'

const COMMON_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
}

/**
 * Direct fetch provider - fetches content directly from the server
 */
export async function fetchDirect(url: string, signal?: AbortSignal): Promise<ForageResult> {
  const start = Date.now()
  try {
    const response = await fetch(url, {
      headers: COMMON_HEADERS,
      redirect: 'follow',
      signal,
    })

    if (!response.ok) {
      return {
        status: 'error',
        error: `HTTP ${response.status}: ${response.statusText}`,
        source: 'direct',
        duration: Date.now() - start,
      }
    }

    const html = await response.text()

    // Check for challenge pages (Cloudflare, etc.)
    const isChallenged =
      html.includes('id="challenge-running"') ||
      html.includes('id="challenge-error-title"') ||
      html.includes('cf-challenge') ||
      html.includes('captcha')

    if (html.length < 100 || isChallenged) {
      return {
        status: 'error',
        error: isChallenged ? 'Challenge page detected' : 'Response too small',
        source: 'direct',
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      source: 'direct',
      duration: Date.now() - start,
    }
  } catch (error) {
    return {
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      source: 'direct',
      duration: Date.now() - start,
    }
  }
}
