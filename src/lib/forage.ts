import { Readability } from '@mozilla/readability'
import { createClientOnlyFn } from '@tanstack/react-start'
import TurndownService from 'turndown'
import { playwrightForage } from './playwright'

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

 * Status of forage operation

 */

export type ForageStatus =
  | { phase: 'idle' }
  | {
      phase: 'fetching'

      localFetch: 'pending' | 'success' | 'failed'

      playwright: 'pending' | 'success' | 'failed'

      detail?: string
    }
  | { phase: 'parsing' }
  | { phase: 'complete'; source: 'local' | 'playwright' }
  | { phase: 'failed'; error: string }

/**

 * Result with source information

 */

export interface ForageResult {
  content: string

  markdown: string

  title?: string

  excerpt?: string

  source: 'local' | 'playwright'
}

/**

 * Forage with progress tracking

 */

export const forageWithProgress = createClientOnlyFn(
  async (url: string, onProgress?: (status: ForageStatus) => void): Promise<ForageResult> => {
    const controller = new AbortController()

    let localFetchStatus: 'pending' | 'success' | 'failed' = 'pending'

    let playwrightStatus: 'pending' | 'success' | 'failed' = 'pending'

    let source: 'local' | 'playwright' = 'local'

    const updateProgress = () => {
      onProgress?.({
        phase: 'fetching',

        localFetch: localFetchStatus,

        playwright: playwrightStatus,
      })
    }

    try {
      updateProgress()

      // GitHub and many modern sites block direct fetch or return minimal HTML.

      // We still try local fetch for speed, but Playwright is our robust fallback.

      const localFetchPromise = fetch(url, { signal: controller.signal })

        .then(async (res) => {
          if (!res.ok) throw new Error(`Client fetch failed with status ${res.status}`)

          const html = await res.text()

          // If HTML is too short, it might be a challenge page or redirect

          if (html.length < 500) throw new Error('Client fetch returned suspiciously small content')

          console.log(`[forage] Local fetch success for ${url} (${html.length} chars)`)

          localFetchStatus = 'success'

          source = 'local'

          updateProgress()

          return html
        })

        .catch((error) => {
          console.warn(`[forage] Local fetch failed for ${url}:`, error.message)

          localFetchStatus = 'failed'

          updateProgress()

          throw error
        })

      const playwrightPromise = (async () => {
        const result = await playwrightForage({ data: url, signal: controller.signal })

        if (result.status === 'success') {
          console.log(`[forage] Playwright success for ${url}`)

          playwrightStatus = 'success'

          source = 'playwright'

          updateProgress()

          return result.html
        }

        if (result.status === 'rate-limited') {
          playwrightStatus = 'failed'

          throw new RateLimitError(result.message, result.retryAfter)
        }

        playwrightStatus = 'failed'

        throw new Error(result.message)
      })()

      let html: string

      try {
        // Try local first, but if it fails, wait for playwright

        html = await localFetchPromise

        controller.abort() // Only abort if local won
      } catch {
        // Local failed, wait for playwright

        html = await playwrightPromise
      }

      onProgress?.({ phase: 'parsing' })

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
        '.v-align-middle', // Often used for icons/badges in GH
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
          // If we find a strong content signal, we can prune the doc to just that
          // create a new doc from the found element to isolate content
          const newDoc = document.implementation.createHTMLDocument(doc.title)
          newDoc.body.innerHTML = found.innerHTML
          targetDoc = newDoc
          break
        }
      }

      // Readability usually handles the rest
      const reader = new Readability(targetDoc, {
        charThreshold: 20,
      })
      const result = reader.parse()
      if (!result || !result.content) {
        console.error('[forage] Readability failed to parse content')

        // Fallback: if readability fails, try to just take the main content or body
        const fallback = doc.querySelector('article') || doc.querySelector('main') || doc.body
        if (!fallback || !fallback.textContent?.trim()) {
          throw new Error('Could not extract readable content from this page.')
        }

        onProgress?.({ phase: 'complete', source })

        const title = doc.title || 'Untitled'
        return {
          content: fallback.innerHTML,
          markdown: new TurndownService().turndown(fallback.innerHTML),
          title,
          source,
        }
      }

      const { content, title: parsedTitle, excerpt: parsedExcerpt } = result

      onProgress?.({ phase: 'complete', source })

      return {
        content,
        markdown: new TurndownService().turndown(content),
        title: parsedTitle ?? undefined,
        excerpt: parsedExcerpt ?? undefined,
        source,
      }
    } catch (error) {
      controller.abort()
      const message = getErrorMessage(error, url)
      onProgress?.({ phase: 'failed', error: message })
      throw new Error(message)
    }
  },
)

/**
 * Extract a user-friendly error message from fetch errors
 */
function getErrorMessage(error: unknown, url: string): string {
  // Handle AggregateError from Promise.any
  if (error instanceof AggregateError) {
    const errors = error.errors
    // Look for specific error patterns in the individual errors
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
