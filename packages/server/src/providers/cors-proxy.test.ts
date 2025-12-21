import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fetchCorsProxy, DEFAULT_CORS_PROXIES } from './cors-proxy.js'

describe('CORS Proxy Provider', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('should have default proxy configurations', () => {
    expect(DEFAULT_CORS_PROXIES.length).toBeGreaterThan(0)
    expect(DEFAULT_CORS_PROXIES[0]).toHaveProperty('url')
    expect(DEFAULT_CORS_PROXIES[0]).toHaveProperty('format')
  })

  it('should return success for valid HTML response', async () => {
    const mockHtml =
      '<html><body><h1>Hello World</h1><p>This is proxied content with enough text to pass validation.</p></body></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(mockHtml),
    })

    const proxy = { url: 'https://corsproxy.io/?url=', format: 'prefix' as const }
    const result = await fetchCorsProxy('https://example.com', proxy)

    expect(result.status).toBe('success')
    expect(result.html).toBe(mockHtml)
    expect(result.source).toContain('cors-proxy')
  })

  it('should properly encode target URL in prefix format', async () => {
    const mockHtml =
      '<html><body><h1>Test</h1><p>Content with enough characters to pass validation check properly.</p></body></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(mockHtml),
    })

    const proxy = { url: 'https://corsproxy.io/?url=', format: 'prefix' as const }
    await fetchCorsProxy('https://example.com/path?query=value', proxy)

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('https%3A%2F%2Fexample.com'),
      expect.any(Object),
    )
  })

  it('should return error for HTTP error response', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    })

    const proxy = DEFAULT_CORS_PROXIES[0]
    const result = await fetchCorsProxy('https://example.com', proxy)

    expect(result.status).toBe('error')
    expect(result.error).toContain('503')
  })

  it('should detect challenge pages', async () => {
    const challengeHtml =
      '<html><body class="cf-challenge">Checking browser... This content is long enough to pass size validation check.</body></html>'

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(challengeHtml),
    })

    const proxy = DEFAULT_CORS_PROXIES[0]
    const result = await fetchCorsProxy('https://protected.com', proxy)

    expect(result.status).toBe('error')
    expect(result.error).toContain('Challenge page detected')
  })

  it('should handle network errors', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('CORS proxy unreachable'))

    const proxy = DEFAULT_CORS_PROXIES[0]
    const result = await fetchCorsProxy('https://example.com', proxy)

    expect(result.status).toBe('error')
    expect(result.error).toBe('CORS proxy unreachable')
  })
})
