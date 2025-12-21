import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Normalizes a URL string by adding https:// protocol if missing.
 * Returns null if the input cannot be a valid URL.
 */
export function normalizeUrl(input: string): string | null {
  if (!input || !input.trim()) return null

  let url = input.trim()

  if (/\s/.test(url)) return null

  // If no protocol, add https://
  if (!url.match(/^[a-z][a-z0-9+.-]*:\/\//i)) {
    url = `https://${url}`
  }

  // Validate by trying to parse
  try {
    const parsed = new URL(url)
    // Only allow http/https
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.href
  } catch {
    return null
  }
}

/**
 * Checks if a string looks like a valid URL (with or without protocol).
 */
export function isValidUrl(input: string): boolean {
  return normalizeUrl(input) !== null
}
