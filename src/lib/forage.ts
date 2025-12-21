import { Readability } from '@mozilla/readability'
import { createClientOnlyFn } from '@tanstack/react-start'
import TurndownService from 'turndown'
import { playwrightForage } from './playwright'

export const forage = createClientOnlyFn(async (url: string) => {
  const controller = new AbortController()

  try {
    const html = await Promise.any([
      fetch(url, { signal: controller.signal }).then((res) => {
        if (!res.ok) throw new Error('Client fetch failed')
        return res.text()
      }),
      playwrightForage({ data: url, signal: controller.signal }),
    ])
    controller.abort()

    const doc = new DOMParser().parseFromString(html, 'text/html')
    const { textContent: _, content, ...article } = new Readability(doc).parse() || {}

    if (!content) throw new Error('Failed to parse article')

    return {
      ...article,
      content,
      markdown: new TurndownService().turndown(content),
    }
  } catch (error) {
    controller.abort()
    throw error
  }
})
