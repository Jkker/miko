import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { type ProviderStore, DEFAULT_PROVIDERS, createDefaultStats } from './types'

/**
 * Zustand store for managing providers with persistence
 */
export const useProviderStore = create<ProviderStore>()(
  persist(
    (set, get) => ({
      providers: DEFAULT_PROVIDERS.map((p, i) => ({
        ...p,
        id: `${p.type}-${i}`,
        stats: createDefaultStats(),
      })),

      addProvider: (provider) => {
        const id = `${provider.type}-${Date.now()}`
        set((state) => ({
          providers: [...state.providers, { ...provider, id, stats: createDefaultStats() }],
        }))
      },

      updateProvider: (id, updates) => {
        set((state) => ({
          providers: state.providers.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        }))
      },

      removeProvider: (id) => {
        set((state) => ({
          providers: state.providers.filter((p) => p.id !== id),
        }))
      },

      toggleProvider: (id) => {
        set((state) => ({
          providers: state.providers.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
        }))
      },

      updateStats: (id, result) => {
        set((state) => ({
          providers: state.providers.map((p) => {
            if (p.id !== id) return p

            const stats = { ...p.stats }
            stats.totalRequests++
            stats.lastUsed = Date.now()

            if (result.status === 'success') {
              stats.successfulRequests++
              // Update rolling average response time
              stats.avgResponseTime =
                (stats.avgResponseTime * (stats.successfulRequests - 1) + result.duration) /
                stats.successfulRequests
              stats.lastError = null
            } else if (result.status === 'error') {
              stats.failedRequests++
              stats.lastError = result.error || 'Unknown error'
            } else if (result.status === 'rate-limited') {
              stats.failedRequests++
              stats.lastError = 'Rate limited'
              stats.rateLimitedUntil = Date.now() + (result.retryAfter || 30000)
            }

            return { ...p, stats }
          }),
        }))
      },

      getEnabledProviders: () => {
        const providers = get().providers
        return providers
          .filter((p) => {
            if (!p.enabled) return false
            // Skip rate-limited providers
            if (p.stats.rateLimitedUntil && p.stats.rateLimitedUntil > Date.now()) {
              return false
            }
            return true
          })
          .toSorted((a, b) => a.priority - b.priority)
      },

      resetStats: (id) => {
        set((state) => ({
          providers: state.providers.map((p) =>
            p.id === id ? { ...p, stats: createDefaultStats() } : p,
          ),
        }))
      },
    }),
    {
      name: 'miko-providers',
      version: 1,
    },
  ),
)
