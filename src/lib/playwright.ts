import playwright, { launch } from '@cloudflare/playwright'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

const MAX_RETRIES = 3
const INITIAL_BACKOFF = 1000

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const playwrightForage = createServerFn({ method: 'POST' })
  .inputValidator((url: string) => url)
  .handler(async ({ data: url }) => {
    let lastError: any = null

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        console.log(`[playwright] Checking limits (attempt ${attempt + 1})`)
        const limits = await playwright.limits(env.PLAYWRIGHT)
        console.log(`[playwright] Current limits:`, JSON.stringify(limits))

        if (limits.allowedBrowserAcquisitions === 0) {
          const waitTime = limits.timeUntilNextAllowedBrowserAcquisition || 5000
          console.log(`[playwright] Rate limited. Waiting ${waitTime}ms before retry...`)
          await sleep(waitTime)
          if (attempt === MAX_RETRIES - 1) {
            throw new Error(`Rate limit exceeded. Try again in ${Math.ceil(waitTime / 1000)}s.`)
          }
          continue
        }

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
        } finally {
          await browser.close()
        }
      } catch (err: any) {
        lastError = err
        console.warn(`[playwright] Attempt ${attempt + 1} failed:`, err.message)

        // If it's a 429 or "Unable to create new browser", wait and retry
        if (err.message?.includes('429') || err.message?.includes('Unable to create new browser')) {
          const backoff = INITIAL_BACKOFF * Math.pow(2, attempt)
          console.log(`[playwright] Retrying in ${backoff}ms...`)
          await sleep(backoff)
          continue
        }

        // Other errors might not be worth retrying
        throw err
      }
    }

    throw lastError || new Error('Failed to fetch content after multiple attempts')
  })
