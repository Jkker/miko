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
      playwright: 'pending' | 'success' | 'failed' | 'retrying'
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

const MAX_PLAYWRIGHT_RETRIES = 5

/**
 * Forage with progress tracking
 */
export const forageWithProgress = createClientOnlyFn(
  async (url: string, onProgress?: (status: ForageStatus) => void): Promise<ForageResult> => {
    const controller = new AbortController()

    let localFetchStatus: 'pending' | 'success' | 'failed' = 'pending'
    let playwrightStatus: 'pending' | 'success' | 'failed' | 'retrying' = 'pending'
    let source: 'local' | 'playwright' = 'local'
    let detail: string | undefined

    const updateProgress = () => {
      onProgress?.({
        phase: 'fetching',
        localFetch: localFetchStatus,
        playwright: playwrightStatus,
        detail,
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

      const playwrightWithRetry = async (): Promise<string> => {
        for (let attempt = 0; attempt < MAX_PLAYWRIGHT_RETRIES; attempt++) {
          if (controller.signal.aborted) throw new Error('Aborted')

          playwrightStatus = attempt > 0 ? 'retrying' : 'pending'
          detail = attempt > 0 ? `Retry ${attempt}/${MAX_PLAYWRIGHT_RETRIES}...` : undefined
          updateProgress()

          try {
            const result = await playwrightForage({ data: url, signal: controller.signal })

            if (result.status === 'success') {
              console.log(`[forage] Playwright success on attempt ${attempt + 1}`)
              playwrightStatus = 'success'
              source = 'playwright'
              detail = undefined
              updateProgress()
              return result.html
            }

            if (result.status === 'rate-limited') {
              const waitTime = Math.ceil(result.retryAfter / 1000)
              console.warn(`[forage] Rate limited. Waiting ${waitTime}s.`)

              for (let i = waitTime; i > 0; i--) {
                if (controller.signal.aborted) throw new Error('Aborted')
                detail = `Rate limited. Retrying in ${i}s...`
                updateProgress()
                await new Promise((f) => setTimeout(f, 1000))
              }
              continue
            }

            throw new Error(result.message)
          } catch (err: any) {
            console.error(`[forage] Playwright attempt ${attempt + 1} failed:`, err.message)
            if (attempt === MAX_PLAYWRIGHT_RETRIES - 1) throw err
            await new Promise((f) => setTimeout(f, 2000))
          }
        }
        throw new Error('Playwright failed after multiple attempts')
      }

      const playwrightPromise = playwrightWithRetry().catch((err) => {
        playwrightStatus = 'failed'
        detail = err.message
        updateProgress()
        throw err
      })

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

      // Basic cleanup for GitHub specifically if needed, but Readability usually handles it
      const result = new Readability(doc).parse()

      if (!result || !result.content) {
        console.error('[forage] Readability failed to parse content')
        throw new Error('Failed to parse article')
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
