import { Readability } from '@mozilla/readability'
import { createClientOnlyFn } from '@tanstack/react-start'
import TurndownService from 'turndown'
import {
  type ProviderConfig,
  raceProviders,
  fetchWithProvider,
  useProviderStore,
} from './providers'

/**
 * Custom error for rate limiting
 */
export class RateLimitError extends Error {
  retryAfter: number

  constructor(message: string, retryAfter: number) {
    super(message)
    this.name = 'RateLimitError'
    this.retryAfter = retryAfter
  }
}

/**
 * Provider fetch status
 */
export interface ProviderFetchStatus {
  providerId: string
  providerName: string
  status: 'pending' | 'success' | 'failed' | 'rate-limited'
  duration?: number
  error?: string
}

/**
 * Status of forage operation
 */
export type ForageStatus =
  | { phase: 'idle' }
  | {
      phase: 'fetching'
      providers: ProviderFetchStatus[]
      detail?: string
    }
  | { phase: 'parsing' }
  | { phase: 'complete'; source: string; providerId: string }
  | { phase: 'failed'; error: string }

/**
 * Result with source information
 */
export interface ForageResult {
  content: string
  markdown: string
  title?: string
  excerpt?: string
  source: string // Provider ID or name
  providerId: string
  subtitles?: {
    plaintext: string
    timestamped: string
  }
}

/**
 * Parse HTML content using Readability
 */
function parseContent(html: string): {
  content: string
  title?: string
  excerpt?: string
} {
  const doc = new DOMParser().parseFromString(html, 'text/html')

  // Remove noise that confuses readability/turndown
  const noiseSelectors = [
    'nav',
    'footer',
    'header',
    'script',
    'style',
    'noscript',
    'iframe',
    '.gh-header-show',
    '.AppHeader',
    '.AppFooter',
    '.v-align-middle',
  ]
  noiseSelectors.forEach((s) => doc.querySelectorAll(s).forEach((el) => el.remove()))

  // Specific targets for GitHub/shadcn to help Readability
  const contentSelectors = [
    'article',
    'main',
    '.repository-content',
    '.markdown-body',
    '[role="main"]',
  ]

  let targetDoc = doc
  for (const selector of contentSelectors) {
    const found = doc.querySelector(selector)
    if (found && found.textContent && found.textContent.length > 200) {
      const newDoc = document.implementation.createHTMLDocument(doc.title)
      newDoc.body.innerHTML = found.innerHTML
      targetDoc = newDoc
      break
    }
  }

  const reader = new Readability(targetDoc, { charThreshold: 20 })
  const parsed = reader.parse()

  if (!parsed || !parsed.content) {
    const fallback = doc.querySelector('article') || doc.querySelector('main') || doc.body
    if (!fallback) {
      throw new Error('Could not extract any content from this page.')
    }
    return {
      content: fallback.innerHTML,
      title: doc.title || 'Untitled',
    }
  }

  return {
    content: parsed.content,
    title: parsed.title ?? undefined,
    excerpt: parsed.excerpt ?? undefined,
  }
}

/**
 * Forage with progress tracking using provider system
 */
export const forageWithProgress = createClientOnlyFn(
  async (url: string, onProgress?: (status: ForageStatus) => void): Promise<ForageResult> => {
    const store = useProviderStore.getState()
    const allEnabledProviders = store.getEnabledProviders()

    // Apply rule-based routing to filter providers
    const { matchProviderRule } = await import('./providers/rules')
    const rule = matchProviderRule(url)
    const recommendedTypes = new Set(rule.providers)

    // Filter providers based on recommended types
    const enabledProviders = allEnabledProviders.filter((p) => recommendedTypes.has(p.type))

    // If no providers match, fall back to all enabled providers
    const providersToUse = enabledProviders.length > 0 ? enabledProviders : allEnabledProviders

    // Initialize provider status
    const providerStatuses: Map<string, ProviderFetchStatus> = new Map()
    providersToUse.forEach((p) => {
      providerStatuses.set(p.id, {
        providerId: p.id,
        providerName: p.name,
        status: 'pending',
      })
    })

    const updateProgress = () => {
      onProgress?.({
        phase: 'fetching',
        providers: Array.from(providerStatuses.values()),
      })
    }

    try {
      updateProgress()

      // Race all providers
      const result = await raceProviders(url, providersToUse, {
        timeout: 60000,
        onProviderResult: (provider, providerResult) => {
          const status: ProviderFetchStatus = {
            providerId: provider.id,
            providerName: provider.name,
            status:
              providerResult.status === 'success'
                ? 'success'
                : providerResult.status === 'rate-limited'
                  ? 'rate-limited'
                  : 'failed',
            duration: providerResult.duration,
            error: providerResult.error,
          }
          providerStatuses.set(provider.id, status)
          store.updateStats(provider.id, providerResult)
          updateProgress()
        },
      })

      if (result.status === 'success' && result.html) {
        const winningProvider = providersToUse.find((p) => p.id === result.providerId)
        console.log(`[forage] Success via ${winningProvider?.name || result.providerId} for ${url}`)

        onProgress?.({ phase: 'parsing' })

        const { content, title, excerpt } = parseContent(result.html)

        onProgress?.({
          phase: 'complete',
          source: winningProvider?.name || result.providerId,
          providerId: result.providerId,
        })

        return {
          content,
          markdown: new TurndownService().turndown(content),
          title,
          excerpt,
          source: winningProvider?.name || result.providerId,
          providerId: result.providerId,
          subtitles: result.metadata?.subtitles,
        }
      }

      if (result.status === 'rate-limited') {
        throw new RateLimitError(result.error || 'Rate limited', result.retryAfter || 30000)
      }

      throw new Error(result.error || 'All providers failed')
    } catch (error) {
      const message = getErrorMessage(error, url)
      onProgress?.({ phase: 'failed', error: message })
      throw new Error(message, { cause: error })
    }
  },
)

/**
 * Forage with a specific provider (for manual selection)
 */
export const forageWithProvider = createClientOnlyFn(
  async (
    url: string,
    provider: ProviderConfig,
    onProgress?: (status: ForageStatus) => void,
  ): Promise<ForageResult> => {
    const store = useProviderStore.getState()

    onProgress?.({
      phase: 'fetching',
      providers: [
        {
          providerId: provider.id,
          providerName: provider.name,
          status: 'pending',
        },
      ],
    })

    try {
      const result = await fetchWithProvider(url, provider)
      store.updateStats(provider.id, result)

      if (result.status === 'success' && result.html) {
        onProgress?.({ phase: 'parsing' })

        const { content, title, excerpt } = parseContent(result.html)

        onProgress?.({
          phase: 'complete',
          source: provider.name,
          providerId: provider.id,
        })

        return {
          content,
          markdown: new TurndownService().turndown(content),
          title,
          excerpt,
          source: provider.name,
          providerId: provider.id,
          subtitles: result.metadata?.subtitles,
        }
      }

      if (result.status === 'rate-limited') {
        throw new RateLimitError(result.error || 'Rate limited', result.retryAfter || 30000)
      }

      throw new Error(result.error || 'Provider failed')
    } catch (error) {
      const message = getErrorMessage(error, url)
      onProgress?.({ phase: 'failed', error: message })
      throw new Error(message, { cause: error })
    }
  },
)

/**
 * Extract a user-friendly error message from fetch errors
 */
function getErrorMessage(error: unknown, url: string): string {
  if (error instanceof AggregateError) {
    const errors = error.errors
    for (const err of errors) {
      if (err instanceof Error) {
        const msg = err.message.toLowerCase()
        if (msg.includes('net::err_name_not_resolved') || msg.includes('getaddrinfo')) {
          return `Could not resolve domain. Check if the URL is correct: ${new URL(url).hostname}`
        }
        if (msg.includes('net::err_connection_refused')) {
          return `Connection refused. The server may be down or blocking requests.`
        }
        if (msg.includes('net::err_connection_timed_out') || msg.includes('timeout')) {
          return `Connection timed out. The server took too long to respond.`
        }
        if (msg.includes('net::err_ssl') || msg.includes('certificate')) {
          return `SSL/TLS error. The website has an invalid or expired certificate.`
        }
      }
    }
    return `Failed to fetch content from ${new URL(url).hostname}. The website may be unreachable or blocking automated requests.`
  }

  if (error instanceof Error) {
    if (error.message === 'Failed to parse article') {
      return `Could not extract article content. The page may not contain readable content.`
    }
    return error.message
  }

  return 'An unexpected error occurred while fetching the content.'
}

/**
 * Legacy forage function for backwards compatibility
 */
export const forage = createClientOnlyFn(async (url: string) => {
  const result = await forageWithProgress(url)
  return result
})
