import type { CorsProxyConfig, ForageResult } from '../types.js'

const COMMON_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
}

/**
 * Default CORS proxy configurations
 */
export const DEFAULT_CORS_PROXIES: CorsProxyConfig[] = [
  { url: 'https://corsproxy.io/?url=', format: 'prefix' },
  { url: 'https://api.allorigins.win/raw?url=', format: 'prefix' },
  { url: 'https://cors.sh/', format: 'prefix' },
]

/**
 * Build the proxied URL based on proxy config
 */
function buildProxiedUrl(targetUrl: string, proxy: CorsProxyConfig): string {
  if (proxy.format === 'prefix') {
    return `${proxy.url}${encodeURIComponent(targetUrl)}`
  }
  // query format
  const url = new URL(proxy.url)
  url.searchParams.set(proxy.queryParam || 'url', targetUrl)
  return url.toString()
}

/**
 * CORS proxy provider - fetches content through a CORS proxy
 */
export async function fetchCorsProxy(
  url: string,
  proxy: CorsProxyConfig,
  signal?: AbortSignal,
): Promise<ForageResult> {
  const start = Date.now()
  const proxyName = new URL(proxy.url).hostname
  try {
    const proxiedUrl = buildProxiedUrl(url, proxy)

    const response = await fetch(proxiedUrl, {
      headers: COMMON_HEADERS,
      redirect: 'follow',
      signal,
    })

    if (!response.ok) {
      return {
        status: 'error',
        error: `HTTP ${response.status}: ${response.statusText}`,
        source: `cors-proxy:${proxyName}`,
        duration: Date.now() - start,
      }
    }

    const html = await response.text()

    // Check for challenge pages or errors
    const isChallenged =
      html.includes('id="challenge-running"') ||
      html.includes('cf-challenge') ||
      html.includes('captcha')

    if (html.length < 100 || isChallenged) {
      return {
        status: 'error',
        error: isChallenged ? 'Challenge page detected' : 'Response too small',
        source: `cors-proxy:${proxyName}`,
        duration: Date.now() - start,
      }
    }

    return {
      status: 'success',
      html,
      source: `cors-proxy:${proxyName}`,
      duration: Date.now() - start,
    }
  } catch (error) {
    return {
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      source: `cors-proxy:${proxyName}`,
      duration: Date.now() - start,
    }
  }
}
