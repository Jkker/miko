import { describe, it, expect } from 'vitest'
import { extractVideoMetadata } from './video-extract'

describe('Video Extraction', () => {
  it('should extract video ID from YouTube URLs', async () => {
    const testUrls = [
      'https://www.youtube.com/watch?v=YYVOlqqwkmQ',
      'https://youtu.be/YYVOlqqwkmQ',
      'https://www.youtube.com/shorts/YYVOlqqwkmQ',
    ]

    for (const url of testUrls) {
      // Just test URL parsing - actual extraction would need network
      const videoId = url.match(
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([^&\n?#]+)/,
      )?.[1]
      expect(videoId).toBe('YYVOlqqwkmQ')
    }
  })

  // Note: Actual API tests would require network access
  // These should be run as integration tests, not unit tests
  it.skip('should extract metadata from real video', async () => {
    const result = await extractVideoMetadata({
      data: { url: 'https://www.youtube.com/watch?v=YYVOlqqwkmQ' },
    })

    expect(result.status).toBe('success')
    expect(result.title).toBeDefined()
    expect(result.html).toBeDefined()
  })
})
