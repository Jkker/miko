/**
 * Result of a forage (scraping) operation
 */
export interface ForageResult {
  status: 'success' | 'error'
  html?: string
  source?: string
  error?: string
  duration?: number
}

/**
 * Provider configuration for different scraping methods
 */
export interface ProviderConfig {
  type: 'direct' | 'cors-proxy' | 'patchright' | 'browserless' | 'firecrawl'
  name: string
  enabled: boolean
  priority: number
  config?: Record<string, unknown>
}

/**
 * CORS proxy configuration
 */
export interface CorsProxyConfig {
  url: string
  format: 'prefix' | 'query'
  queryParam?: string
}

/**
 * Browserless configuration
 */
export interface BrowserlessConfig {
  endpoint: string
  token?: string
}

/**
 * Firecrawl configuration
 */
export interface FirecrawlConfig {
  endpoint: string
  apiKey: string
}

/**
 * Server configuration
 */
export interface ServerConfig {
  port: number
  corsOrigins: string[]
  providers: ProviderConfig[]
  corsProxies: CorsProxyConfig[]
  browserless?: BrowserlessConfig
  firecrawl?: FirecrawlConfig
  raceTimeout: number
  maxConcurrent: number
}

/**
 * Health check response
 */
export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'error'
  version: string
  providers: Array<{
    name: string
    type: string
    status: 'available' | 'unavailable' | 'rate-limited'
  }>
  uptime: number
}
