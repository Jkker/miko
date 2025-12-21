/**
 * Provider orchestrator - races multiple providers and returns first success
 */

import type { ProviderConfig, ForageProviderResult } from './types'
import { executeProvider } from './fetchers'

export interface RaceOptions {
  timeout?: number // Overall timeout in ms
  onProviderResult?: (provider: ProviderConfig, result: ForageProviderResult) => void
}

/**
 * Race multiple providers and return the first successful result
 * All providers are started concurrently, first success wins
 */
export async function raceProviders(
  url: string,
  providers: ProviderConfig[],
  options: RaceOptions = {},
): Promise<ForageProviderResult> {
  const { timeout = 60000, onProviderResult } = options

  if (providers.length === 0) {
    return {
      status: 'error',
      error: 'No providers enabled',
      providerId: 'none',
      duration: 0,
    }
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  // Track results for reporting
  const results: Map<string, ForageProviderResult> = new Map()

  try {
    // Create promise for each provider
    const providerPromises = providers.map(async (provider) => {
      try {
        const result = await executeProvider(url, provider, controller.signal)
        results.set(provider.id, result)
        onProviderResult?.(provider, result)

        if (result.status === 'success') {
          // Cancel other requests on success
          controller.abort()
          return result
        }

        // Don't reject on error/rate-limit, let Promise.any handle it
        throw new Error(result.error || 'Provider failed')
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          // Aborted due to success elsewhere
          throw err
        }
        throw err
      }
    })

    // Race all providers
    const result = await Promise.any(providerPromises)
    clearTimeout(timeoutId)
    return result
  } catch (err: unknown) {
    clearTimeout(timeoutId)

    // All providers failed
    if (err instanceof AggregateError) {
      // Find the most useful error message
      const errors = Array.from(results.values())
        .filter((r) => r.status === 'error')
        .map((r) => r.error)

      return {
        status: 'error',
        error: `All providers failed: ${errors.join(', ')}`,
        providerId: 'all',
        duration: 0,
      }
    }

    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: 'unknown',
      duration: 0,
    }
  }
}

/**
 * Fetch with a single provider (for manual selection)
 */
export async function fetchWithProvider(
  url: string,
  provider: ProviderConfig,
  timeout = 60000,
): Promise<ForageProviderResult> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const result = await executeProvider(url, provider, controller.signal)
    clearTimeout(timeoutId)
    return result
  } catch (err: unknown) {
    clearTimeout(timeoutId)
    return {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      providerId: provider.id,
      duration: 0,
    }
  }
}
