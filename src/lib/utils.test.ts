import { describe, expect, it } from 'vitest'
import { normalizeUrl, isValidUrl } from './utils'

describe('normalizeUrl', () => {
  it('should return null for empty input', () => {
    expect(normalizeUrl('')).toBeNull()
    expect(normalizeUrl('   ')).toBeNull()
  })

  it('should return URL as-is if it has https protocol', () => {
    expect(normalizeUrl('https://example.com')).toBe('https://example.com/')
    expect(normalizeUrl('https://example.com/path')).toBe('https://example.com/path')
  })

  it('should return URL as-is if it has http protocol', () => {
    expect(normalizeUrl('http://example.com')).toBe('http://example.com/')
  })

  it('should add https:// prefix if missing', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com/')
    expect(normalizeUrl('example.com/path?query=1')).toBe('https://example.com/path?query=1')
  })

  it('should handle URLs with www', () => {
    expect(normalizeUrl('www.example.com')).toBe('https://www.example.com/')
  })

  it('should reject non-http/https protocols', () => {
    expect(normalizeUrl('ftp://example.com')).toBeNull()
    expect(normalizeUrl('file:///path/to/file')).toBeNull()
    expect(normalizeUrl('javascript:alert(1)')).toBeNull()
  })

  it('should reject invalid URLs', () => {
    expect(normalizeUrl('not a url')).toBeNull()
    // Note: "just-text" is technically valid as a hostname
  })

  it('should handle URLs with ports', () => {
    expect(normalizeUrl('localhost:3000')).toBe('https://localhost:3000/')
    expect(normalizeUrl('example.com:8080/path')).toBe('https://example.com:8080/path')
  })
})

describe('isValidUrl', () => {
  it('should return true for valid URLs', () => {
    expect(isValidUrl('https://example.com')).toBe(true)
    expect(isValidUrl('http://example.com')).toBe(true)
    expect(isValidUrl('example.com')).toBe(true)
    expect(isValidUrl('www.example.com')).toBe(true)
  })

  it('should return false for invalid URLs', () => {
    expect(isValidUrl('')).toBe(false)
    expect(isValidUrl('   ')).toBe(false)
    expect(isValidUrl('not a url')).toBe(false)
  })
})
