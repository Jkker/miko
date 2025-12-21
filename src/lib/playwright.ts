import { launch } from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

export const playwrightForage = createServerFn({ method: 'POST' })
  .inputValidator((url: string) => url)
  .handler(async ({ data: url }) => {
    console.log(`[playwright] Launching browser for ${url}`)
    const browser = await launch(env.PLAYWRIGHT, { keep_alive: 600000 })
    try {
      const page = await browser.newPage()
      console.log(`[playwright] Navigating to ${url}`)
      // GitHub and some other sites need more than domcontentloaded
      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })

      // Extra wait for dynamic content
      await page.waitForTimeout(2000)

      const html = await page.content()
      console.log(`[playwright] Successfully fetched content for ${url} (${html.length} chars)`)
      await page.close()
      return html
    } catch (err) {
      console.error(`[playwright] Failed to fetch ${url}:`, err)
      throw err
    }
  })
