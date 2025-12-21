import { Readability } from '@mozilla/readability'
import TurndownService from 'turndown'
import { useServersStore } from './servers'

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
      serverFetch: 'pending' | 'success' | 'failed'
      detail?: string
    }
  | { phase: 'parsing' }
  | { phase: 'complete'; source: string }
  | { phase: 'failed'; error: string }

/**
 * Result with source information
 */
export interface ForageResult {
  content: string
  markdown: string
  title?: string
  excerpt?: string
  source: string
}

/**
 * Fetch from a single server
 */
async function fetchFromServer(
  serverUrl: string,
  targetUrl: string,
  signal?: AbortSignal,
): Promise<
  { status: 'success'; html: string; source: string } | { status: 'error'; error: string }
> {
  try {
    const response = await fetch(`${serverUrl}/api/forage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: targetUrl }),
      signal,
    })

    if (!response.ok) {
      return { status: 'error', error: `HTTP ${response.status}` }
    }

    const data = await response.json()
    if (data.status === 'success' && data.html) {
      return { status: 'success', html: data.html, source: data.source || serverUrl }
    }
    return { status: 'error', error: data.error || 'Unknown error' }
  } catch (error) {
    return { status: 'error', error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Try local fetch (for same-origin or CORS-enabled URLs)
 */
async function tryLocalFetch(
  url: string,
  signal?: AbortSignal,
): Promise<
  { status: 'success'; html: string; source: string } | { status: 'error'; error: string }
> {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal,
    })

    if (!response.ok) {
      return { status: 'error', error: `HTTP ${response.status}` }
    }

    const html = await response.text()

    // Check for challenge pages
    const isChallenged =
      html.includes('id="challenge-running"') ||
      html.includes('cf-challenge') ||
      html.includes('captcha')

    if (html.length < 100 || isChallenged) {
      return { status: 'error', error: 'Content blocked or too small' }
    }

    return { status: 'success', html, source: 'local' }
  } catch (error) {
    return { status: 'error', error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Forage with progress tracking - races local fetch, CORS proxies, and server backends
 */
export async function forageWithProgress(
  url: string,
  onProgress?: (status: ForageStatus) => void,
): Promise<ForageResult> {
  const controller = new AbortController()
  const servers = useServersStore.getState().getEnabledServers()

  let source = 'unknown'

  const updateProgress = (
    localStatus: 'pending' | 'success' | 'failed',
    serverStatus: 'pending' | 'success' | 'failed',
  ) => {
    onProgress?.({
      phase: 'fetching',
      localFetch: localStatus,
      serverFetch: serverStatus,
    })
  }

  try {
    updateProgress('pending', 'pending')

    // Race all fetch methods concurrently
    const promises: Array<
      Promise<
        { status: 'success'; html: string; source: string } | { status: 'error'; error: string }
      >
    > = []

    // 1. Local fetch (direct CORS request)
    promises.push(tryLocalFetch(url, controller.signal))

    // 2. Server backends
    for (const server of servers) {
      promises.push(fetchFromServer(server.url, url, controller.signal))
    }

    // Race for the first successful result
    const result = await raceForSuccess(promises)

    if (result.status === 'success') {
      source = result.source
      updateProgress(
        source === 'local' ? 'success' : 'failed',
        source !== 'local' ? 'success' : 'failed',
      )

      const html = result.html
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

      let targetDoc: Document = doc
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
        console.error('[forage] Readability failed to parse content')
        const fallback = doc.querySelector('article') || doc.querySelector('main') || doc.body

        if (!fallback) {
          throw new Error('Could not extract any content from this page.')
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

      const { content, title: parsedTitle, excerpt: parsedExcerpt } = parsed
      onProgress?.({ phase: 'complete', source })

      return {
        content,
        markdown: new TurndownService().turndown(content),
        title: parsedTitle ?? undefined,
        excerpt: parsedExcerpt ?? undefined,
        source,
      }
    }

    throw new Error('All fetch methods failed')
  } catch (error) {
    controller.abort()
    const message = getErrorMessage(error, url)
    onProgress?.({ phase: 'failed', error: message })
    throw new Error(message)
  }
}

/**
 * Race promises and return the first successful result
 */
async function raceForSuccess<T extends { status: string }>(
  promises: Array<Promise<T>>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let pendingCount = promises.length
    const errors: Error[] = []

    if (pendingCount === 0) {
      reject(new Error('No fetch methods configured'))
      return
    }

    for (const promise of promises) {
      promise
        .then((result) => {
          if (result.status === 'success') {
            resolve(result)
          } else {
            pendingCount--
            errors.push(new Error((result as { error?: string }).error || 'Unknown error'))
            if (pendingCount === 0) {
              reject(new AggregateError(errors, 'All fetch methods failed'))
            }
          }
        })
        .catch((error: Error) => {
          pendingCount--
          errors.push(error)
          if (pendingCount === 0) {
            reject(new AggregateError(errors, 'All fetch methods failed'))
          }
        })
    }
  })
}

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
export async function forage(url: string): Promise<ForageResult> {
  return forageWithProgress(url)
}
