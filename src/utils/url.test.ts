import { describe, expect, it } from 'vitest'
import { normalizeURL, isValidURL } from './url'

describe('normalizeURL', () => {
  it('should return null for empty input', () => {
    expect(normalizeURL('')).toBeNull()
    expect(normalizeURL('   ')).toBeNull()
  })

  it('should return URL as-is if it has https protocol', () => {
    expect(normalizeURL('https://example.com')).toBe('https://example.com/')
    expect(normalizeURL('https://example.com/path')).toBe('https://example.com/path')
  })

  it('should return URL as-is if it has http protocol', () => {
    expect(normalizeURL('http://example.com')).toBe('http://example.com/')
  })

  it('should add https:// prefix if missing', () => {
    expect(normalizeURL('example.com')).toBe('https://example.com/')
    expect(normalizeURL('example.com/path?query=1')).toBe('https://example.com/path?query=1')
  })

  it('should handle URLs with www', () => {
    expect(normalizeURL('www.example.com')).toBe('https://www.example.com/')
  })

  it('should reject non-http/https protocols', () => {
    expect(normalizeURL('ftp://example.com')).toBeNull()
    expect(normalizeURL('file:///path/to/file')).toBeNull()
    expect(normalizeURL('javascript:alert(1)')).toBeNull()
  })

  it('should reject invalid URLs', () => {
    expect(normalizeURL('not a url')).toBeNull()
    expect(normalizeURL('abcddf')).toBeNull()
    expect(normalizeURL('.com')).toBeNull()
    expect(normalizeURL('example.cooom')).toBeNull()

    // Reject userinfo (deceptive inputs like "example.com@evil.com").
    expect(normalizeURL('example.com@evil.com')).toBeNull()
    expect(normalizeURL('http://example.com@evil.com')).toBeNull()
    expect(normalizeURL('https://user@example.com')).toBeNull()
    expect(normalizeURL('https://user:pass@example.com')).toBeNull()
  })

  it('should handle URLs with ports', () => {
    expect(normalizeURL('example.com:8080/path')).toBe('https://example.com:8080/path')
    expect(normalizeURL('localhost:3000')).toBeNull()
  })

  it('should accept multi-part public suffixes', () => {
    expect(normalizeURL('example.co.uk')).toBe('https://example.co.uk/')
    expect(normalizeURL('https://sub.example.co.uk/path')).toBe('https://sub.example.co.uk/path')
  })

  it('should reject non-ICANN / unknown TLDs', () => {
    expect(normalizeURL('https://example.invalidtld')).toBeNull()
    expect(normalizeURL('example.invalidtld')).toBeNull()
  })

  it('should reject inputs containing whitespace', () => {
    expect(normalizeURL('example.com /path')).toBeNull()
    expect(normalizeURL('example.com/\npath')).toBeNull()
    expect(normalizeURL('https://exa mple.com')).toBeNull()
  })

  it('should normalize IDN domains (punycode)', () => {
    expect(normalizeURL('bücher.de')).toBe('https://xn--bcher-kva.de/')
  })
})

describe('isValidURL', () => {
  it('should return true for valid URLs', () => {
    expect(isValidURL('https://example.com')).toBe(true)
    expect(isValidURL('http://example.com')).toBe(true)
    expect(isValidURL('example.com')).toBe(true)
    expect(isValidURL('www.example.com')).toBe(true)
  })

  it('should return false for invalid URLs', () => {
    expect(isValidURL('')).toBe(false)
    expect(isValidURL('   ')).toBe(false)
    expect(isValidURL('not a url')).toBe(false)
  })
})
