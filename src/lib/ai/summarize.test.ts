import { beforeEach, describe, expect, it, vi } from 'vitest'
import { summarize } from './summarize'
import type { AIProviderConfig } from './store'

// Mock AI SDK
vi.mock('ai', () => ({
  generateText: vi.fn(),
}))

vi.mock('@ai-sdk/openai', () => ({
  createOpenAI: vi.fn(),
}))

vi.mock('@ai-sdk/anthropic', () => ({
  createAnthropic: vi.fn(),
}))

describe('AI Summarization', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Chrome Summarizer API', () => {
    it('should use Chrome Summarizer API when available', async () => {
      const mockSummarizer = {
        summarize: vi.fn().mockResolvedValue('Test summary from Chrome'),
        destroy: vi.fn(),
      }

      // Mock Chrome Summarizer API
      global.window = {
        ai: {
          summarizer: {
            create: vi.fn().mockResolvedValue(mockSummarizer),
          },
        },
      } as unknown as Window & typeof globalThis

      const config: AIProviderConfig = {
        type: 'chrome-summarizer',
      }

      const result = await summarize({
        content: 'This is test content to summarize',
        title: 'Test Title',
        providerConfig: config,
      })

      expect(result.text).toBe('Test summary from Chrome')
      expect(result.provider).toBe('chrome-summarizer')
      expect(result.generatedAt).toBeGreaterThan(0)
      expect(mockSummarizer.summarize).toHaveBeenCalledWith('This is test content to summarize')
      expect(mockSummarizer.destroy).toHaveBeenCalled()
    })

    it('should throw error when Chrome Summarizer API is not available', async () => {
      global.window = {} as unknown as Window & typeof globalThis

      const config: AIProviderConfig = {
        type: 'chrome-summarizer',
      }

      await expect(
        summarize({
          content: 'Test content',
          providerConfig: config,
        }),
      ).rejects.toThrow('Chrome Summarizer API not available')
    })
  })

  describe('AI SDK Providers', () => {
    it('should use OpenAI provider when configured', async () => {
      const { generateText } = await import('ai')
      const { createOpenAI } = await import('@ai-sdk/openai')

      const mockModel = vi.fn()
      const mockOpenAI = vi.fn().mockReturnValue(mockModel)
      vi.mocked(createOpenAI).mockReturnValue(
        mockOpenAI as unknown as ReturnType<typeof createOpenAI>,
      )
      vi.mocked(generateText).mockResolvedValue({
        text: 'Test summary from OpenAI',
      } as unknown as Awaited<ReturnType<typeof generateText>>)

      const config: AIProviderConfig = {
        type: 'openai',
        apiKey: 'test-key',
        model: 'gpt-4o-mini',
      }

      const result = await summarize({
        content: 'This is test content to summarize',
        title: 'Test Title',
        providerConfig: config,
      })

      expect(result.text).toBe('Test summary from OpenAI')
      expect(result.provider).toBe('openai')
      expect(createOpenAI).toHaveBeenCalledWith({
        apiKey: 'test-key',
        baseURL: undefined,
      })
      expect(generateText).toHaveBeenCalled()
    })

    it('should use Anthropic provider when configured', async () => {
      const { generateText } = await import('ai')
      const { createAnthropic } = await import('@ai-sdk/anthropic')

      const mockModel = vi.fn()
      const mockAnthropic = vi.fn().mockReturnValue(mockModel)
      vi.mocked(createAnthropic).mockReturnValue(
        mockAnthropic as unknown as ReturnType<typeof createAnthropic>,
      )
      vi.mocked(generateText).mockResolvedValue({
        text: 'Test summary from Anthropic',
      } as unknown as Awaited<ReturnType<typeof generateText>>)

      const config: AIProviderConfig = {
        type: 'anthropic',
        apiKey: 'test-key',
        model: 'claude-3-5-haiku-20241022',
      }

      const result = await summarize({
        content: 'This is test content to summarize',
        providerConfig: config,
      })

      expect(result.text).toBe('Test summary from Anthropic')
      expect(result.provider).toBe('anthropic')
      expect(createAnthropic).toHaveBeenCalledWith({
        apiKey: 'test-key',
        baseURL: undefined,
      })
    })

    it('should throw error when API key is missing for OpenAI', async () => {
      const config: AIProviderConfig = {
        type: 'openai',
        model: 'gpt-4o-mini',
      }

      await expect(
        summarize({
          content: 'Test content',
          providerConfig: config,
        }),
      ).rejects.toThrow('OpenAI API key is required')
    })

    it('should throw error when API key is missing for Anthropic', async () => {
      const config: AIProviderConfig = {
        type: 'anthropic',
        model: 'claude-3-5-haiku-20241022',
      }

      await expect(
        summarize({
          content: 'Test content',
          providerConfig: config,
        }),
      ).rejects.toThrow('Anthropic API key is required')
    })
  })

  describe('Content truncation', () => {
    it('should truncate long content to 5000 characters', async () => {
      const mockSummarizer = {
        summarize: vi.fn().mockResolvedValue('Summary of truncated content'),
        destroy: vi.fn(),
      }

      global.window = {
        ai: {
          summarizer: {
            create: vi.fn().mockResolvedValue(mockSummarizer),
          },
        },
      } as unknown as Window & typeof globalThis

      const longContent = 'a'.repeat(10000)
      const config: AIProviderConfig = {
        type: 'chrome-summarizer',
      }

      await summarize({
        content: longContent,
        providerConfig: config,
      })

      expect(mockSummarizer.summarize).toHaveBeenCalledWith('a'.repeat(5000))
    })
  })

  describe('Disabled provider', () => {
    it('should throw error when provider is disabled', async () => {
      // Clean up Chrome Summarizer API mock
      global.window = {} as unknown as Window & typeof globalThis

      const config: AIProviderConfig = {
        type: 'disabled',
      }

      await expect(
        summarize({
          content: 'Test content',
          providerConfig: config,
        }),
      ).rejects.toThrow('AI summarization is disabled')
    })
  })
})
