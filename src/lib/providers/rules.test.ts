import { describe, expect, it } from 'vitest'
import { matchProviderRule, isVideoPlatform, getRecommendedProviders } from './rules'

describe('Provider Rules', () => {
  describe('YouTube Detection', () => {
    it('should match youtube.com URLs', () => {
      const rule = matchProviderRule('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      expect(rule.name).toBe('youtube')
      expect(rule.providers).toContain('yt-dlp')
    })

    it('should match youtu.be URLs', () => {
      const rule = matchProviderRule('https://youtu.be/dQw4w9WgXcQ')
      expect(rule.name).toBe('youtube')
      expect(rule.providers).toContain('yt-dlp')
    })

    it('should match youtube shorts', () => {
      const rule = matchProviderRule('https://www.youtube.com/shorts/abc123')
      expect(rule.name).toBe('youtube')
    })
  })

  describe('Bilibili Detection', () => {
    it('should match bilibili.com URLs', () => {
      const rule = matchProviderRule('https://www.bilibili.com/video/BV1xx411c7mD')
      expect(rule.name).toBe('bilibili')
      expect(rule.providers).toContain('yt-dlp')
    })
  })

  describe('Other Video Platforms', () => {
    it('should match Vimeo', () => {
      const rule = matchProviderRule('https://vimeo.com/123456789')
      expect(rule.name).toBe('vimeo')
    })

    it('should match Twitter/X', () => {
      const xRule = matchProviderRule('https://x.com/user/status/123')
      expect(xRule.name).toBe('twitter')

      const twitterRule = matchProviderRule('https://twitter.com/user/status/123')
      expect(twitterRule.name).toBe('twitter')
    })

    it('should match TikTok', () => {
      const rule = matchProviderRule('https://www.tiktok.com/@user/video/123')
      expect(rule.name).toBe('tiktok')
    })

    it('should match Reddit', () => {
      const rule = matchProviderRule('https://www.reddit.com/r/videos/comments/abc123/title/')
      expect(rule.name).toBe('reddit')
    })

    it('should match Twitch', () => {
      const rule = matchProviderRule('https://www.twitch.tv/channel')
      expect(rule.name).toBe('twitch')
    })

    it('should match Dailymotion', () => {
      const rule = matchProviderRule('https://www.dailymotion.com/video/x8abc123')
      expect(rule.name).toBe('dailymotion')
    })
  })

  describe('Default Web Pages', () => {
    it('should use default rule for regular websites', () => {
      const rule = matchProviderRule('https://example.com/article')
      expect(rule.name).toBe('default-web')
      expect(rule.providers).toContain('direct')
      expect(rule.providers).toContain('cloudflare')
    })

    it('should use default rule for GitHub', () => {
      const rule = matchProviderRule('https://github.com/user/repo')
      expect(rule.name).toBe('default-web')
    })
  })

  describe('isVideoPlatform', () => {
    it('should return true for video platforms', () => {
      expect(isVideoPlatform('https://www.youtube.com/watch?v=123')).toBe(true)
      expect(isVideoPlatform('https://www.bilibili.com/video/123')).toBe(true)
      expect(isVideoPlatform('https://vimeo.com/123')).toBe(true)
    })

    it('should return false for regular websites', () => {
      expect(isVideoPlatform('https://example.com')).toBe(false)
      expect(isVideoPlatform('https://github.com/user/repo')).toBe(false)
    })
  })

  describe('getRecommendedProviders', () => {
    it('should recommend yt-dlp for video platforms', () => {
      const providers = getRecommendedProviders('https://www.youtube.com/watch?v=123')
      expect(providers).toContain('yt-dlp')
    })

    it('should recommend direct and cloudflare for regular sites', () => {
      const providers = getRecommendedProviders('https://example.com')
      expect(providers).toContain('direct')
      expect(providers).toContain('cloudflare')
    })
  })
})
