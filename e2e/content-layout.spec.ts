import { expect, test } from '@playwright/test'

const sampleHtml = encodeURIComponent(
  `<h2>Cloudflare Browser Rendering</h2><p>This is a long document used to verify scrolling and layout.</p>${'<p>More content for scrolling.</p>'.repeat(60)}`,
)

const sampleTitle = encodeURIComponent('Layout Doc')

test.describe('Content layout and navbar behavior', () => {
  test('renders shared HTML with single-page scroll and auto-hides navbar', async ({ page }) => {
    await page.goto(`/ingest?text=${sampleHtml}&title=${sampleTitle}`)

    const header = page.locator('nav[data-hidden]')

    await expect(header).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cloudflare Browser Rendering' })).toBeVisible()

    expect(await page.locator('main script').count()).toBe(0)

    await page.evaluate(() => window.scrollTo(0, 1400))
    await expect(header).toHaveAttribute('data-hidden', 'true')

    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(header).toHaveAttribute('data-hidden', 'false')
  })
})
