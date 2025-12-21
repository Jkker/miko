import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from './db'
import type { Item } from './db'
import * as forage from './forage'
import { ingest, generateRobustSlug, slugify } from './ingest'

// Mock DB fully to avoid side effects
vi.mock('./db', () => ({
  queries: {
    getAllIds: vi.fn(),
    getItemById: vi.fn(),
  },
  commands: {
    saveItem: vi.fn(),
  },
}))

vi.mock('./forage', () => ({
  forageWithProgress: vi.fn(),
}))

const createItem = (overrides: Partial<Item> = {}): Item => ({
  id: 'hello-world',
  html: '<p>Old Content</p>',
  markdown: 'Old Content',
  title: 'Hello World',
  url: 'http://example.com',
  excerpt: '',
  fetchedAt: Date.now(),
  createdAt: Date.now(),
  status: 'saved',
  tags: [],
  category: 'unknown',
  ...overrides,
})

describe('Logic: slugify', () => {
  it('should slugify correctly', () => {
    expect(slugify('Hello World')).toBe('hello-world')
    expect(slugify('  Test  ')).toBe('test')
    expect(slugify('Foo & Bar')).toBe('foo-bar')
  })
})

describe('Logic: generateRobustSlug', () => {
  it('should return base slug if unique', () => {
    const ids = new Set<string>()
    const slug = generateRobustSlug('My Title', Date.now(), ids)
    expect(slug).toBe('my-title')
  })

  it('should find shortest unique substring on collision', () => {
    const ids = new Set(['test'])
    // Date: 2025...
    // test-2025...

    vi.useFakeTimers()
    vi.setSystemTime(new Date('2020-01-01T00:00:00Z'))
    // string: test-2020-01-01-00-00-00

    const slug = generateRobustSlug('Test', Date.now(), ids)
    // Check "test-" -> skipped (ends with -)
    // Check "test-2" -> free
    expect(slug).toBe('test-2')
    vi.useRealTimers()
  })

  it('should skip used substrings', () => {
    const ids = new Set(['test', 'test-'])
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2020-01-01T00:00:00Z'))
    const slug = generateRobustSlug('Test', Date.now(), ids)
    // Check "test-" -> taken
    // Check "test-2" -> taken? No.
    expect(slug).toBe('test-2')
    vi.useRealTimers()
  })

  it('should handle complex collision', () => {
    const ids = new Set(['foo', 'foo-2', 'foo-20'])
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2020-01-01T00:00:00Z'))
    // foo-2020-01-01...
    // base: foo
    // 4: foo-
    // 5: foo-2 (taken)
    // 6: foo-20 (taken)
    // 7: foo-202

    const slug = generateRobustSlug('Foo', Date.now(), ids)
    expect(slug).toBe('foo-202')
    vi.useRealTimers()
  })
})

describe('Ingest Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-01-01T12:00:00Z')) // Fixed time
  })

  it('should ingest a new item correctly', async () => {
    // Setup
    const mockIds = new Set<string>()
    vi.mocked(db.queries.getAllIds).mockResolvedValue(mockIds)
    vi.mocked(db.queries.getItemById).mockResolvedValue(null)
    vi.mocked(forage.forageWithProgress).mockResolvedValue({
      content: '<h1>Hello</h1>',
      markdown: '# Hello',
      title: 'Hello World',
      excerpt: 'A greeting',
      source: 'direct',
      providerId: 'direct-0',
    })

    // Execute
    const result = await ingest({ url: 'http://example.com' })

    // Assert
    expect(result.id).toBe('hello-world')
    expect(db.commands.saveItem).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'hello-world',
        title: 'Hello World',
        fetchedAt: new Date('2025-01-01T12:00:00Z').getTime(),
        status: 'saved',
        category: 'unknown',
        tags: [],
      }),
    )
  })

  it('should ingest raw text without fetching', async () => {
    const now = Date.now()
    const mockIds = new Set<string>()
    vi.mocked(db.queries.getAllIds).mockResolvedValue(mockIds)
    vi.mocked(db.queries.getItemById).mockResolvedValue(null)

    const result = await ingest({ text: 'Local note', title: 'Local Note' })

    expect(forage.forageWithProgress).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      id: 'local-note',
      title: 'Local Note',
      markdown: 'Local note',
    })
    expect(db.commands.saveItem).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'local-note',
        markdown: 'Local note',
        fetchedAt: now,
        category: 'unknown',
        status: 'saved',
      }),
    )
  })

  // Test slug generation logic specifically implicitly via ingest flow with collision
  it('should handle simple slug collision by appending date substring', async () => {
    // Setup
    const mockIds = new Set(['hello-world'])
    vi.mocked(db.queries.getAllIds).mockResolvedValue(mockIds)
    vi.mocked(db.queries.getItemById).mockResolvedValue(
      createItem({ markdown: 'Old Content', html: '<p>Old Content</p>' }),
    )

    vi.mocked(forage.forageWithProgress).mockResolvedValue({
      content: '<h1>New Content</h1>',
      markdown: '# New Content',
      title: 'Hello World',
      excerpt: 'New stuff',
      source: 'direct',
      providerId: 'direct-0',
    })

    // Execute
    const result = await ingest({ url: 'http://example.com/new' })

    // Assert
    // Verify pure logic output first locally to know what to expect
    // slugify("Hello World") -> "hello-world"
    // date -> 2025-01-01-12-00-00
    // "hello-world-2025-..."
    // "hello-world" (len 11)
    // slice(0, 12) -> "hello-world-"

    expect(result.id).toMatch(/^hello-world-/)
    expect(result.message).toContain('Content changed')
    expect(db.commands.saveItem).toHaveBeenCalled()
  })

  it('should match redundant content and return existing ID', async () => {
    // Setup
    const mockIds = new Set(['hello-world'])
    vi.mocked(db.queries.getAllIds).mockResolvedValue(mockIds)
    vi.mocked(db.queries.getItemById).mockResolvedValue(
      createItem({ markdown: '# Same', html: '<h1>Same</h1>' }),
    )

    vi.mocked(forage.forageWithProgress).mockResolvedValue({
      content: '<h1>Same</h1>',
      markdown: '# Same',
      title: 'Hello World',
      excerpt: '',
      source: 'direct',
      providerId: 'direct-0',
    })

    // Execute
    const result = await ingest({ url: 'http://example.com/same' })

    // Assert
    expect(result.id).toBe('hello-world')
    expect(result.message).toContain('already exists')
    expect(db.commands.saveItem).not.toHaveBeenCalled()
  })
})
