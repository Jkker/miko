import type { ForageResult, ServerConfig } from '../types.js'
import {
  fetchDirect,
  fetchCorsProxy,
  fetchPatchright,
  fetchBrowserless,
  fetchFirecrawl,
  DEFAULT_CORS_PROXIES,
} from '../providers/index.js'

interface ForageOptions {
  url: string
  config: ServerConfig
  signal?: AbortSignal
}

/**
 * Race all enabled providers and return the first successful result
 */
export async function forage(options: ForageOptions): Promise<ForageResult> {
  const { url, config, signal } = options
  const controller = new AbortController()

  // Link external signal to our controller
  if (signal) {
    signal.addEventListener('abort', () => controller.abort())
  }

  // Create race timeout
  const timeoutId = setTimeout(() => controller.abort(), config.raceTimeout)

  const promises: Array<Promise<ForageResult>> = []

  // Direct fetch (always available)
  promises.push(fetchDirect(url, controller.signal))

  // CORS proxies
  const corsProxies = config.corsProxies.length > 0 ? config.corsProxies : DEFAULT_CORS_PROXIES

  for (const proxy of corsProxies) {
    promises.push(fetchCorsProxy(url, proxy, controller.signal))
  }

  // Patchright (if enabled)
  const patchrightProvider = config.providers.find((p) => p.type === 'patchright' && p.enabled)
  if (patchrightProvider) {
    promises.push(fetchPatchright(url, controller.signal))
  }

  // Browserless (if configured)
  if (config.browserless) {
    const browserlessProvider = config.providers.find((p) => p.type === 'browserless' && p.enabled)
    if (browserlessProvider) {
      promises.push(fetchBrowserless(url, config.browserless, controller.signal))
    }
  }

  // Firecrawl (if configured)
  if (config.firecrawl) {
    const firecrawlProvider = config.providers.find((p) => p.type === 'firecrawl' && p.enabled)
    if (firecrawlProvider) {
      promises.push(fetchFirecrawl(url, config.firecrawl, controller.signal))
    }
  }

  try {
    // Race all providers, return first success
    const result = await raceForSuccess(promises)
    clearTimeout(timeoutId)
    controller.abort() // Cancel remaining requests
    return result
  } catch (error) {
    clearTimeout(timeoutId)
    // All providers failed
    return {
      status: 'error',
      error: error instanceof Error ? error.message : 'All providers failed to fetch content',
    }
  }
}

/**
 * Race promises and return the first successful result
 * Throws if all promises fail
 */
async function raceForSuccess(promises: Array<Promise<ForageResult>>): Promise<ForageResult> {
  return new Promise((resolve, reject) => {
    let pendingCount = promises.length
    const errors: Error[] = []

    if (pendingCount === 0) {
      reject(new Error('No providers configured'))
      return
    }

    for (const promise of promises) {
      promise
        .then((result) => {
          if (result.status === 'success') {
            resolve(result)
            return result
          } else {
            pendingCount--
            errors.push(new Error(result.error || 'Unknown error'))
            if (pendingCount === 0) {
              reject(
                new AggregateError(
                  errors,
                  'All providers failed: ' + errors.map((e) => e.message).join(', '),
                ),
              )
            }
            return result
          }
        })
        .catch((error: Error) => {
          pendingCount--
          errors.push(error)
          if (pendingCount === 0) {
            reject(
              new AggregateError(
                errors,
                'All providers failed: ' + errors.map((e) => e.message).join(', '),
              ),
            )
          }
          return undefined
        })
    }
  })
}

/**
 * Get default server config
 */
export function getDefaultConfig(): ServerConfig {
  return {
    port: parseInt(process.env.PORT || '3001', 10),
    corsOrigins: ['*'],
    providers: [
      { type: 'direct', name: 'Direct Fetch', enabled: true, priority: 1 },
      { type: 'cors-proxy', name: 'CORS Proxy', enabled: true, priority: 2 },
      { type: 'patchright', name: 'Patchright Browser', enabled: true, priority: 3 },
      { type: 'browserless', name: 'Browserless', enabled: false, priority: 4 },
      { type: 'firecrawl', name: 'Firecrawl', enabled: false, priority: 5 },
    ],
    corsProxies: DEFAULT_CORS_PROXIES,
    raceTimeout: 30000,
    maxConcurrent: 10,
  }
}
