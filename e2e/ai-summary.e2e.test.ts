import { test, expect } from '@playwright/test'

test.describe('AI Summary Feature', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should show AI settings in settings page', async ({ page }) => {
    // Navigate to settings
    await page.goto('/settings')

    // Check for AI Summarization section
    await expect(page.locator('text=AI Summarization')).toBeVisible()

    // Check for provider dropdown
    const providerSelect = page.locator('select').first()
    await expect(providerSelect).toBeVisible()

    // Verify provider options exist
    const options = await providerSelect.locator('option').allTextContents()
    expect(options.some((o) => o.includes('Disabled'))).toBeTruthy()
    expect(options.some((o) => o.includes('Chrome Summarizer'))).toBeTruthy()
    expect(options.some((o) => o.includes('OpenAI'))).toBeTruthy()
    expect(options.some((o) => o.includes('Anthropic'))).toBeTruthy()
  })

  test('should show/hide API key fields based on provider selection', async ({ page }) => {
    await page.goto('/settings')

    const providerSelect = page.locator('select').first()

    // Select OpenAI
    await providerSelect.selectOption('openai')
    await expect(page.locator('input[placeholder*="API key"]')).toBeVisible()
    await expect(page.locator('input[placeholder*="gpt"]')).toBeVisible()

    // Select Chrome Summarizer
    await providerSelect.selectOption('chrome-summarizer')
    await expect(page.locator('input[placeholder*="API key"]')).not.toBeVisible()

    // Select Disabled
    await providerSelect.selectOption('disabled')
    await expect(page.locator('input[placeholder*="API key"]')).not.toBeVisible()
  })

  test('should save AI provider settings', async ({ page }) => {
    await page.goto('/settings')

    const providerSelect = page.locator('select').first()

    // Select Chrome Summarizer
    await providerSelect.selectOption('chrome-summarizer')

    // Click save button
    await page.click('button:has-text("Save AI Settings")')

    // Should show success toast
    await expect(page.locator('text=AI settings saved')).toBeVisible()

    // Reload page and verify settings persisted
    await page.reload()
    await expect(providerSelect).toHaveValue('chrome-summarizer')
  })

  test('should display summary section on item detail page', async ({ page }) => {
    // Create a test item
    const testTitle = 'Test Article ' + Date.now()
    const testText = 'This is a test article with some content. '.repeat(20)
    await page.goto(
      `/ingest?text=${encodeURIComponent(testText)}&title=${encodeURIComponent(testTitle)}`,
    )

    // Wait for content to be saved
    await expect(page.locator('h1')).toContainText(testTitle)

    // Check for AI Summary section
    await expect(page.locator('text=AI Summary')).toBeVisible()

    // Should show generate button since no summary exists yet
    await expect(page.locator('button:has-text("Generate Summary")')).toBeVisible()
  })

  test('should generate summary with Chrome Summarizer API if available', async ({
    page,
    browserName,
  }) => {
    // This test only runs on Chromium with Summarizer API enabled
    test.skip(browserName !== 'chromium', 'Chrome Summarizer API only available in Chromium')

    // Check if Chrome Summarizer API is available
    const hasAPI = await page.evaluate(() => {
      // @ts-expect-error - Chrome Summarizer API is experimental
      return 'ai' in window && 'summarizer' in window.ai
    })

    test.skip(!hasAPI, 'Chrome Summarizer API not available in this browser')

    // Configure to use Chrome Summarizer
    await page.goto('/settings')
    const providerSelect = page.locator('select').first()
    await providerSelect.selectOption('chrome-summarizer')
    await page.click('button:has-text("Save AI Settings")')
    await expect(page.locator('text=AI settings saved')).toBeVisible()

    // Create a test item
    const testTitle = 'AI Summary Test ' + Date.now()
    const testText =
      'This is a comprehensive test article about artificial intelligence and machine learning. ' +
      'AI has revolutionized many industries including healthcare, finance, and transportation. ' +
      'Machine learning algorithms can now process vast amounts of data and make predictions. ' +
      'Deep learning, a subset of machine learning, uses neural networks with multiple layers. ' +
      'Natural language processing enables computers to understand and generate human language. '
    await page.goto(
      `/ingest?text=${encodeURIComponent(testText)}&title=${encodeURIComponent(testTitle)}`,
    )

    // Wait for content to be saved
    await expect(page.locator('h1')).toContainText(testTitle)

    // Find and click the generate summary button
    await page.click('button:has-text("Generate Summary")')

    // Wait for summary to be generated (may take a few seconds)
    await expect(page.locator('button:has-text("Generating...")')).toBeVisible({ timeout: 2000 })

    // Wait for summary to appear
    await expect(page.locator('text=Generated by chrome-summarizer')).toBeVisible({
      timeout: 30000,
    })

    // Verify summary text is displayed
    const summaryText = await page
      .locator('text=AI Summary')
      .locator('..')
      .locator('p')
      .first()
      .textContent()
    expect(summaryText).toBeTruthy()
    expect(summaryText!.length).toBeGreaterThan(10)
  })

  test('should regenerate summary on existing item', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Chrome Summarizer API only available in Chromium')

    const hasAPI = await page.evaluate(() => {
      // @ts-expect-error - Chrome Summarizer API is experimental
      return 'ai' in window && 'summarizer' in window.ai
    })

    test.skip(!hasAPI, 'Chrome Summarizer API not available')

    // Configure Chrome Summarizer
    await page.goto('/settings')
    await page.locator('select').first().selectOption('chrome-summarizer')
    await page.click('button:has-text("Save AI Settings")')

    // Create item and generate summary
    const testTitle = 'Regenerate Test ' + Date.now()
    const testText = 'Content for regeneration test. '.repeat(30)
    await page.goto(
      `/ingest?text=${encodeURIComponent(testText)}&title=${encodeURIComponent(testTitle)}`,
    )
    await expect(page.locator('h1')).toContainText(testTitle)

    // Generate first summary
    await page.click('button:has-text("Generate Summary")')
    await expect(page.locator('text=Generated by chrome-summarizer')).toBeVisible({
      timeout: 30000,
    })

    // Click regenerate button
    await page.click('button:has-text("Regenerate")')
    await expect(page.locator('button:has-text("Generating...")')).toBeVisible()

    // Wait for new summary
    await expect(page.locator('text=Generated by chrome-summarizer')).toBeVisible({
      timeout: 30000,
    })
  })

  test('should not show summary section when AI is disabled', async ({ page }) => {
    // Disable AI summarization
    await page.goto('/settings')
    await page.locator('select').first().selectOption('disabled')
    await page.click('button:has-text("Save AI Settings")')

    // Create a test item
    const testTitle = 'No Summary Test ' + Date.now()
    const testText = 'This item should not show summary section.'
    await page.goto(
      `/ingest?text=${encodeURIComponent(testText)}&title=${encodeURIComponent(testTitle)}`,
    )
    await expect(page.locator('h1')).toContainText(testTitle)

    // Summary section should not be visible
    await expect(page.locator('text=AI Summary')).not.toBeVisible()
  })
})
