/**
 * Rule-based provider routing system
 * Determines which providers should be used based on URL patterns
 */

import type { ProviderType } from './types'

export interface ProviderRule {
  name: string
  pattern: RegExp
  providers: ProviderType[]
  description?: string
}

/**
 * Video hosting platforms supported by yt-dlp
 * Based on https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md
 */
export const VIDEO_PLATFORM_RULES: ProviderRule[] = [
  {
    name: 'youtube',
    pattern: /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i,
    providers: ['yt-dlp'],
    description: 'YouTube videos and playlists',
  },
  {
    name: 'bilibili',
    pattern: /^https?:\/\/(www\.)?bilibili\.com\//i,
    providers: ['yt-dlp'],
    description: 'Bilibili videos',
  },
  {
    name: 'vimeo',
    pattern: /^https?:\/\/(www\.)?vimeo\.com\//i,
    providers: ['yt-dlp'],
    description: 'Vimeo videos',
  },
  {
    name: 'twitter',
    pattern: /^https?:\/\/(www\.)?(twitter\.com|x\.com)\//i,
    providers: ['yt-dlp'],
    description: 'Twitter/X videos',
  },
  {
    name: 'reddit',
    pattern: /^https?:\/\/(www\.)?reddit\.com\/.+\/(v\.redd\.it|comments)\//i,
    providers: ['yt-dlp'],
    description: 'Reddit videos',
  },
  {
    name: 'tiktok',
    pattern: /^https?:\/\/(www\.)?tiktok\.com\/@.+\/video\//i,
    providers: ['yt-dlp'],
    description: 'TikTok videos',
  },
  {
    name: 'twitch',
    pattern: /^https?:\/\/(www\.)?twitch\.tv\//i,
    providers: ['yt-dlp'],
    description: 'Twitch streams and VODs',
  },
  {
    name: 'dailymotion',
    pattern: /^https?:\/\/(www\.)?dailymotion\.com\/video\//i,
    providers: ['yt-dlp'],
    description: 'Dailymotion videos',
  },
]

/**
 * Default rule for web pages (uses existing providers)
 */
export const DEFAULT_WEB_RULE: ProviderRule = {
  name: 'default-web',
  pattern: /.*/,
  providers: ['direct', 'cloudflare'],
  description: 'Standard web pages',
}

/**
 * Match a URL against provider rules
 * Returns the first matching rule or default web rule
 */
export function matchProviderRule(url: string): ProviderRule {
  for (const rule of VIDEO_PLATFORM_RULES) {
    if (rule.pattern.test(url)) {
      return rule
    }
  }
  return DEFAULT_WEB_RULE
}

/**
 * Check if URL is a video platform
 */
export function isVideoPlatform(url: string): boolean {
  return VIDEO_PLATFORM_RULES.some((rule) => rule.pattern.test(url))
}

/**
 * Get recommended providers for a URL
 */
export function getRecommendedProviders(url: string): ProviderType[] {
  const rule = matchProviderRule(url)
  return rule.providers
}
