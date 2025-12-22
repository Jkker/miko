/**
 * Provider types and interfaces for client-side provider management
 */

export type ProviderType =
  | 'cloudflare' // Default CF Browser Rendering (deployed with frontend)
  | 'patchright' // Self-hosted Patchright server
  | 'browserless' // Browserless.io API
  | 'firecrawl' // Firecrawl API
  | 'cors-proxy' // CORS proxy services
  | 'direct' // Direct fetch (client-side)
  | 'yt-dlp' // yt-dlp server for video extraction

export type ProviderStatus = 'active' | 'inactive' | 'error' | 'rate-limited'

export interface ProviderStats {
  totalRequests: number
  successfulRequests: number
  failedRequests: number
  avgResponseTime: number
  lastUsed: number | null
  lastError: string | null
  rateLimitedUntil: number | null
}

export interface ProviderConfig {
  id: string
  name: string
  type: ProviderType
  enabled: boolean
  endpoint?: string // URL for remote providers (patchright server, browserless, firecrawl)
  apiKey?: string // API key for services that require it
  priority: number // Lower = higher priority in racing
  stats: ProviderStats
}

export interface ForageProviderResult {
  status: 'success' | 'error' | 'rate-limited'
  html?: string
  error?: string
  retryAfter?: number
  providerId: string
  duration: number
  metadata?: {
    subtitles?: {
      plaintext: string
      timestamped: string
    }
  }
}

export interface ProviderStore {
  providers: ProviderConfig[]
  addProvider: (provider: Omit<ProviderConfig, 'id' | 'stats'>) => void
  updateProvider: (id: string, updates: Partial<ProviderConfig>) => void
  removeProvider: (id: string) => void
  toggleProvider: (id: string) => void
  updateStats: (id: string, result: ForageProviderResult) => void
  getEnabledProviders: () => ProviderConfig[]
  resetStats: (id: string) => void
}

// Default providers
export const DEFAULT_PROVIDERS: Omit<ProviderConfig, 'id' | 'stats'>[] = [
  {
    name: 'Video Extractor (YouTube, etc.)',
    type: 'yt-dlp',
    enabled: true,
    priority: 0, // Highest priority for video URLs
  },
  {
    name: 'Cloudflare Browser',
    type: 'cloudflare',
    enabled: true,
    priority: 1,
  },
  {
    name: 'Direct Fetch',
    type: 'direct',
    enabled: true,
    priority: 0, // Highest priority - try first
  },
]

// CORS proxy configurations
export const CORS_PROXIES = [
  { name: 'corsproxy.io', url: 'https://corsproxy.io/?url=' },
  { name: 'allorigins.win', url: 'https://api.allorigins.win/raw?url=' },
  { name: 'cors.sh', url: 'https://cors.sh/' },
] as const

export function createDefaultStats(): ProviderStats {
  return {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    avgResponseTime: 0,
    lastUsed: null,
    lastError: null,
    rateLimitedUntil: null,
  }
}
