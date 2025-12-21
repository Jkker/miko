import { describe, expect, it } from 'vitest'
import { createSearchIndex, searchItems, highlightText, getMatchIndices } from './search'
import type { Item } from './db'

const mockItems: Item[] = [
  {
    id: 'test-article-1',
    url: 'https://example.com/1',
    title: 'Introduction to React Hooks',
    html: '<p>Content</p>',
    markdown: '# Content',
    excerpt: 'Learn the fundamentals of React hooks and state management',
    createdAt: Date.now(),
    tags: ['react', 'javascript', 'frontend'],
    status: 'saved',
    category: 'website',
  },
  {
    id: 'test-article-2',
    url: 'https://example.com/2',
    title: 'TypeScript Best Practices',
    html: '<p>Content</p>',
    markdown: '# Content',
    excerpt: 'A comprehensive guide to writing better TypeScript code',
    createdAt: Date.now() - 1000,
    tags: ['typescript', 'javascript'],
    status: 'saved',
    category: 'website',
  },
  {
    id: 'test-article-3',
    url: 'https://example.com/3',
    title: 'CSS Grid Layout Tutorial',
    html: '<p>Content</p>',
    markdown: '# Content',
    excerpt: 'Master CSS grid for modern web layouts',
    createdAt: Date.now() - 2000,
    tags: ['css', 'frontend', 'design'],
    status: 'saved',
    category: 'website',
  },
]

describe('Search: createSearchIndex', () => {
  it('should create a valid Fuse instance', () => {
    const index = createSearchIndex(mockItems)
    expect(index).toBeDefined()
    expect(typeof index.search).toBe('function')
  })

  it('should handle empty items array', () => {
    const index = createSearchIndex([])
    expect(index).toBeDefined()
    const results = index.search('test')
    expect(results).toEqual([])
  })
})

describe('Search: searchItems', () => {
  const fuse = createSearchIndex(mockItems)

  it('should find items by title', () => {
    const results = searchItems(fuse, 'React')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].item.title).toContain('React')
  })

  it('should find items by tags', () => {
    const results = searchItems(fuse, 'frontend')
    expect(results.length).toBe(2)
    const titles = results.map((r) => r.item.title)
    expect(titles).toContain('Introduction to React Hooks')
    expect(titles).toContain('CSS Grid Layout Tutorial')
  })

  it('should find items by excerpt content', () => {
    const results = searchItems(fuse, 'comprehensive guide')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].item.title).toBe('TypeScript Best Practices')
  })

  it('should return empty array for empty query', () => {
    const results = searchItems(fuse, '')
    expect(results).toEqual([])

    const resultsWhitespace = searchItems(fuse, '   ')
    expect(resultsWhitespace).toEqual([])
  })

  it('should return empty array for no matches', () => {
    const results = searchItems(fuse, 'xyznonexistent123')
    expect(results).toEqual([])
  })

  it('should include match information for highlighting', () => {
    const results = searchItems(fuse, 'React')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].matches).toBeDefined()
    expect(Array.isArray(results[0].matches)).toBe(true)
  })

  it('should support extended search with exact match', () => {
    // Extended search: "term" for exact match
    const results = searchItems(fuse, '"React Hooks"')
    expect(results.length).toBe(1)
    expect(results[0].item.title).toBe('Introduction to React Hooks')
  })
})

describe('Search: highlightText', () => {
  it('should return original text when no indices provided', () => {
    const result = highlightText('Hello World', [])
    expect(result).toEqual([{ text: 'Hello World', highlight: false }])
  })

  it('should highlight single match', () => {
    const result = highlightText('Hello World', [[0, 4]])
    expect(result).toEqual([
      { text: 'Hello', highlight: true },
      { text: ' World', highlight: false },
    ])
  })

  it('should highlight multiple matches', () => {
    const result = highlightText('Hello World Hello', [
      [0, 4],
      [12, 16],
    ])
    expect(result).toEqual([
      { text: 'Hello', highlight: true },
      { text: ' World ', highlight: false },
      { text: 'Hello', highlight: true },
    ])
  })

  it('should handle match at end of string', () => {
    const result = highlightText('Hello World', [[6, 10]])
    expect(result).toEqual([
      { text: 'Hello ', highlight: false },
      { text: 'World', highlight: true },
    ])
  })

  it('should handle entire string as match', () => {
    const result = highlightText('Hello', [[0, 4]])
    expect(result).toEqual([{ text: 'Hello', highlight: true }])
  })
})

describe('Search: getMatchIndices', () => {
  it('should return indices for matching key', () => {
    const matches = [
      { key: 'title', value: 'React', indices: [[0, 4] as [number, number]] },
      { key: 'excerpt', value: 'hooks', indices: [[5, 9] as [number, number]] },
    ]
    const indices = getMatchIndices(matches, 'title')
    expect(indices).toEqual([[0, 4]])
  })

  it('should return empty array for non-matching key', () => {
    const matches = [{ key: 'title', value: 'React', indices: [[0, 4] as [number, number]] }]
    const indices = getMatchIndices(matches, 'tags')
    expect(indices).toEqual([])
  })

  it('should return empty array for empty matches', () => {
    const indices = getMatchIndices([], 'title')
    expect(indices).toEqual([])
  })
})
