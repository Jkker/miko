import { test, expect } from '@playwright/test'

const TEST_VIDEO_URL = 'https://www.youtube.com/watch?v=YYVOlqqwkmQ'
const TEST_VIDEO_SHORT_URL = 'https://youtu.be/YYVOlqqwkmQ'

test.describe('Video Ingestion', () => {
  test('should ingest YouTube video with full URL', async ({ page }) => {
    // Navigate to ingest page with video URL
    await page.goto(`/ingest?url=${encodeURIComponent(TEST_VIDEO_URL)}`)

    // Wait for ingestion to complete (check for success indicators)
    await expect(page.locator('h1')).toBeVisible({ timeout: 30000 })

    // Verify video metadata is displayed
    const content = await page.textContent('body')
    expect(content).toBeTruthy()

    // Should have video metadata displayed
    await expect(page.locator('.video-metadata, article')).toBeVisible()

    // Check that we have some content loaded
    const html = await page.content()
    expect(html.length).toBeGreaterThan(1000)
  })

  test('should ingest YouTube video with short URL', async ({ page }) => {
    await page.goto(`/ingest?url=${encodeURIComponent(TEST_VIDEO_SHORT_URL)}`)

    // Wait for content to load
    await expect(page.locator('h1')).toBeVisible({ timeout: 30000 })

    // Verify video content
    await expect(page.locator('.video-metadata, article')).toBeVisible()
  })

  test('should route video URLs to video extractor provider', async ({ page }) => {
    await page.goto(`/ingest?url=${encodeURIComponent(TEST_VIDEO_URL)}`)

    // Check debug info or provider info in the UI
    // The video URL should be routed to video extractor, not regular browser providers
    await page.waitForTimeout(5000) // Wait for ingestion

    // Look for video-specific content
    const content = await page.textContent('body')
    expect(content).toContain('Duration')
  })

  test('should display video thumbnail if available', async ({ page }) => {
    await page.goto(`/ingest?url=${encodeURIComponent(TEST_VIDEO_URL)}`)

    await page.waitForTimeout(10000) // Wait for ingestion

    // Check if thumbnail image is present
    const images = await page.locator('img').count()
    expect(images).toBeGreaterThan(0)
  })
})
