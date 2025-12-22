import { generateText } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { type AIProviderConfig } from './store'

export interface SummaryResult {
  text: string
  provider: string
  generatedAt: number
}

export interface SummarizeOptions {
  content: string
  title?: string
  providerConfig: AIProviderConfig
}

/**
 * Generate a summary using Chrome's built-in Summarizer API
 */
async function summarizeWithChrome(content: string): Promise<SummaryResult> {
  // @ts-expect-error - Chrome Summarizer API is experimental
  if (!('ai' in window) || !('summarizer' in window.ai)) {
    throw new Error('Chrome Summarizer API not available')
  }

  // @ts-expect-error - Chrome Summarizer API is experimental
  const summarizer = await window.ai.summarizer.create({
    type: 'tl;dr',
    format: 'plain-text',
    length: 'medium',
  })

  const summary = await summarizer.summarize(content)
  summarizer.destroy()

  return {
    text: summary,
    provider: 'chrome-summarizer',
    generatedAt: Date.now(),
  }
}

/**
 * Generate a summary using AI SDK with configured provider
 */
async function summarizeWithAISDK(
  content: string,
  title: string | undefined,
  config: AIProviderConfig,
): Promise<SummaryResult> {
  let modelInstance

  switch (config.type) {
    case 'openai': {
      if (!config.apiKey) {
        throw new Error('OpenAI API key is required')
      }
      const openai = createOpenAI({
        apiKey: config.apiKey,
        baseURL: config.baseURL,
      })
      modelInstance = openai(config.model || 'gpt-4o-mini')
      break
    }
    case 'anthropic': {
      if (!config.apiKey) {
        throw new Error('Anthropic API key is required')
      }
      const anthropic = createAnthropic({
        apiKey: config.apiKey,
        baseURL: config.baseURL,
      })
      modelInstance = anthropic(config.model || 'claude-3-5-haiku-20241022')
      break
    }
    default:
      throw new Error(`Unsupported AI provider: ${config.type}`)
  }

  const prompt = title
    ? `Summarize the following content titled "${title}" in 2-3 concise sentences:\n\n${content}`
    : `Summarize the following content in 2-3 concise sentences:\n\n${content}`

  const { text } = await generateText({
    model: modelInstance,
    prompt,
  })

  return {
    text,
    provider: config.type,
    generatedAt: Date.now(),
  }
}

/**
 * Generate a summary using the configured AI provider with automatic fallback
 */
export async function summarize({
  content,
  title,
  providerConfig,
}: SummarizeOptions): Promise<SummaryResult> {
  // Limit content length for summarization (use first 5000 chars)
  const truncatedContent = content.slice(0, 5000)

  try {
    if (providerConfig.type === 'chrome-summarizer') {
      return await summarizeWithChrome(truncatedContent)
    } else if (providerConfig.type !== 'disabled') {
      return await summarizeWithAISDK(truncatedContent, title, providerConfig)
    }
    throw new Error('AI summarization is disabled')
  } catch (error) {
    // If primary provider fails and Chrome Summarizer is available, try it as fallback
    if (providerConfig.type !== 'chrome-summarizer') {
      try {
        // @ts-expect-error - Chrome Summarizer API is experimental
        if ('ai' in window && 'summarizer' in window.ai) {
          return await summarizeWithChrome(truncatedContent)
        }
      } catch {
        // Fallback also failed, re-throw original error
      }
    }
    throw error
  }
}
