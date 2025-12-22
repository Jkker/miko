import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AIProviderType = 'openai' | 'anthropic' | 'chrome-summarizer' | 'disabled'

export interface AIProviderConfig {
  type: AIProviderType
  apiKey?: string
  model?: string
  baseURL?: string
}

export interface AIStore {
  provider: AIProviderConfig
  setProvider: (provider: AIProviderConfig) => void
  isChromeSummarizerAvailable: () => Promise<boolean>
}

/**
 * Zustand store for AI summarization provider configuration
 */
export const useAIStore = create<AIStore>()(
  persist(
    (set) => ({
      provider: {
        type: 'chrome-summarizer', // Default to Chrome Summarizer API if available
      },

      setProvider: (provider) => {
        set({ provider })
      },

      isChromeSummarizerAvailable: async () => {
        // Check if Chrome's built-in Summarizer API is available
        if (typeof window === 'undefined') return false
        // Check for the Summarizer API
        // @ts-expect-error - Chrome Summarizer API is experimental
        return 'ai' in window && 'summarizer' in window.ai
      },
    }),
    {
      name: 'miko-ai-config',
      version: 1,
    },
  ),
)
