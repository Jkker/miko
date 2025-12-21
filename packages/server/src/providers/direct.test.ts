import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fetchDirect } from './direct.js'

describe('Direct Fetch Provider', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('should return success for valid HTML response', async () => {
    const mockHtml =
      '<html><body><h1>Hello World</h1><p>This is a test page with enough content to pass validation.</p></body></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(mockHtml),
    })

    const result = await fetchDirect('https://example.com')

    expect(result.status).toBe('success')
    expect(result.html).toBe(mockHtml)
    expect(result.source).toBe('direct')
    expect(result.duration).toBeGreaterThanOrEqual(0)
  })

  it('should return error for HTTP error response', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
    })

    const result = await fetchDirect('https://example.com/notfound')

    expect(result.status).toBe('error')
    expect(result.error).toContain('404')
    expect(result.source).toBe('direct')
  })

  it('should detect Cloudflare challenge pages', async () => {
    const challengeHtml =
      '<html><body id="challenge-running">Please wait... This is enough content to pass size check</body></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(challengeHtml),
    })

    const result = await fetchDirect('https://protected-site.com')

    expect(result.status).toBe('error')
    expect(result.error).toContain('Challenge page detected')
  })

  it('should reject responses that are too small', async () => {
    const tinyHtml = '<html></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(tinyHtml),
    })

    const result = await fetchDirect('https://example.com')

    expect(result.status).toBe('error')
    expect(result.error).toContain('too small')
  })

  it('should handle network errors', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

    const result = await fetchDirect('https://unreachable.com')

    expect(result.status).toBe('error')
    expect(result.error).toBe('Network error')
    expect(result.source).toBe('direct')
  })

  it('should respect abort signal', async () => {
    const controller = new AbortController()
    controller.abort()

    global.fetch = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))

    const result = await fetchDirect('https://example.com', controller.signal)

    expect(result.status).toBe('error')
  })
})
