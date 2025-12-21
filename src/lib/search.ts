import Fuse, { type FuseResult, type IFuseOptions } from 'fuse.js'
import type { Item } from './db'

/**
 * Fuse.js configuration for full-text search with weighted fields.
 * Supports extended search syntax for precise queries.
 *
 * @remarks
 * - Title has highest weight (0.4) for primary relevance
 * - Tags have second highest weight (0.35) for category-based search
 * - Excerpt has lower weight (0.25) for content search
 * - Extended search allows: exact match ("term"), prefix (^term), suffix (term$), etc.
 * - Threshold of 0.4 balances fuzzy matching (0=exact, 1=match anything)
 */
const fuseOptions: IFuseOptions<Item> = {
  keys: [
    { name: 'title', weight: 0.4 },
    { name: 'tags', weight: 0.35 },
    { name: 'excerpt', weight: 0.25 },
  ],
  // Threshold: 0 = exact match only, 1 = match everything
  // 0.4 provides good balance for typo tolerance while avoiding false positives
  threshold: 0.4,
  ignoreLocation: true,
  useExtendedSearch: true,
  includeMatches: true,
  includeScore: true,
  minMatchCharLength: 2,
  findAllMatches: true,
}

/**
 * Search result with highlight information
 */
export interface SearchResult<T> {
  item: T
  score: number
  matches: HighlightMatch[]
}

/**
 * Match information for highlighting
 */
export interface HighlightMatch {
  key: string
  value: string
  indices: Array<[number, number]>
}

/**
 * Creates a Fuse search instance for items
 */
export function createSearchIndex(items: Item[]): Fuse<Item> {
  return new Fuse(items, fuseOptions)
}

/**
 * Performs search and returns results with match information for highlighting
 */
export function searchItems(fuse: Fuse<Item>, query: string): SearchResult<Item>[] {
  if (!query.trim()) return []

  const results = fuse.search(query)
  return results.map(transformResult)
}

/**
 * Transform Fuse result to our SearchResult format
 */
function transformResult(result: FuseResult<Item>): SearchResult<Item> {
  const matches: HighlightMatch[] = (result.matches ?? []).map((m) => {
    const raw = m.indices ?? []
    const arr = Array.isArray(raw) ? raw : []
    const indices: Array<[number, number]> = arr
      .filter(
        (r): r is [number, number] =>
          Array.isArray(r) && typeof r[0] === 'number' && typeof r[1] === 'number',
      )
      .map((r) => [r[0], r[1]])

    return {
      key: m.key ?? '',
      value: m.value ?? '',
      indices,
    }
  })

  return {
    item: result.item,
    score: result.score ?? 1,
    matches,
  }
}

/**
 * Highlights text based on match indices
 */
export function highlightText(
  text: string,
  indices: Array<[number, number]>,
): Array<{ text: string; highlight: boolean }> {
  if (!indices.length) return [{ text, highlight: false }]

  const result: Array<{ text: string; highlight: boolean }> = []
  let lastEnd = 0

  // Sort indices by start position
  const sorted = [...indices].toSorted((a, b) => a[0] - b[0])

  for (const [start, end] of sorted) {
    // Add non-highlighted text before this match
    if (lastEnd < start) {
      result.push({ text: text.slice(lastEnd, start), highlight: false })
    }
    // Add highlighted text
    result.push({ text: text.slice(start, end + 1), highlight: true })
    lastEnd = end + 1
  }

  // Add remaining non-highlighted text
  if (lastEnd < text.length) {
    result.push({ text: text.slice(lastEnd), highlight: false })
  }

  return result
}

/**
 * Get highlight indices for a specific field from search results
 */
export function getMatchIndices(matches: HighlightMatch[], key: string): Array<[number, number]> {
  const match = matches.find((m) => m.key === key)
  return match?.indices ?? []
}
