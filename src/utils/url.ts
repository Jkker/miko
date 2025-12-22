import { parse } from 'tldts'

function hasAnyAsciiWhitespace(value: string): boolean {
  // Avoid regex; reject the most common whitespace characters.
  // (URL parsing is permissive in some environments; we want strict user input.)
  return (
    value.includes(' ') ||
    value.includes('\n') ||
    value.includes('\r') ||
    value.includes('\t') ||
    value.includes('\f') ||
    value.includes('\v')
  )
}

function tryParseURL(value: string): URL | null {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

function hasValidIcannTld(hostname: string): boolean {
  if (!hostname) return false

  const parsed = parse(hostname, {
    // Only accept ICANN/PSL-backed TLDs. (No private domains like *.local, etc.)
    allowIcannDomains: true,
    allowPrivateDomains: false,
    // Hostnames come from URL.hostname already; don't try to re-extract.
    extractHostname: false,
    mixedInputs: false,
    validateHostname: true,
  })

  // tldts returns isIp for IPs and isIcann to indicate presence in ICANN PSL.
  if (parsed.isIp === true) return false
  return parsed.isIcann === true && parsed.domain !== null && parsed.publicSuffix !== null
}

/**
 * Normalizes a URL string by adding https:// protocol if missing.
 *
 * Requirements (ingest/search):
 * - Accept only http/https
 * - If protocol is missing, assume https
 * - Hostname must end in a real ICANN/PSL public suffix (reject localhost/IP/unknown TLD)
 * - Reject whitespace inside the input
 * - Reject credentials/userinfo (e.g. user:pass@host)
 */
export const normalizeURL = (input: string): string | null => {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (hasAnyAsciiWhitespace(trimmed)) return null

  // If the input explicitly specifies a scheme (e.g. "ftp://"), do not try to "fix" it.
  // Otherwise treat it as a hostname/path and assume https.
  const url = trimmed.includes('://') ? tryParseURL(trimmed) : tryParseURL(`https://${trimmed}`)
  if (!url) return null

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

  // Avoid deceptive inputs like "example.com@evil.com".
  if (url.username || url.password) return null

  if (!hasValidIcannTld(url.hostname)) return null

  return url.href
}

/**
 * Checks if a string looks like a valid URL (with or without protocol).
 */
export const isValidURL = (input: string) => normalizeURL(input) !== null

export const simplifyURL = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
