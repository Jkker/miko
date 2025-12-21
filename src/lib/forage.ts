import { Readability } from '@mozilla/readability'
import { createClientOnlyFn } from '@tanstack/react-start'
import TurndownService from 'turndown'
import { playwrightForage } from './playwright'

/**
 * Status of forage operation
 */
export type ForageStatus =
  | { phase: 'idle' }
  | {
      phase: 'fetching'
      localFetch: 'pending' | 'success' | 'failed'
      playwright: 'pending' | 'success' | 'failed'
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

      // Race between local fetch and playwright
      const localFetchPromise = fetch(url, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error('Client fetch failed')
          return res.text()
        })
        .then((html) => {
          localFetchStatus = 'success'
          source = 'local'
          updateProgress()
          return html
        })
        .catch((error) => {
          localFetchStatus = 'failed'
          updateProgress()
          throw error
        })

      const playwrightPromise = playwrightForage({ data: url, signal: controller.signal })
        .then((html) => {
          playwrightStatus = 'success'
          source = 'playwright'
          updateProgress()
          return html
        })
        .catch((error) => {
          playwrightStatus = 'failed'
          updateProgress()
          throw error
        })

      const html = await Promise.any([localFetchPromise, playwrightPromise])
      controller.abort()

      onProgress?.({ phase: 'parsing' })

      const doc = new DOMParser().parseFromString(html, 'text/html')
      const {
        textContent: _,
        content,
        title: parsedTitle,
        excerpt: parsedExcerpt,
      } = new Readability(doc).parse() || {}

      if (!content) throw new Error('Failed to parse article')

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
