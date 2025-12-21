import { describe, expect, it } from 'vitest'
import { collectAvailableTags } from './tags'

describe('collectAvailableTags', () => {
  it('returns empty array when no items provided', () => {
    expect(collectAvailableTags()).toEqual([])
    expect(collectAvailableTags([])).toEqual([])
  })

  it('deduplicates and sorts tags', () => {
    const result = collectAvailableTags([{ tags: ['b', 'a', 'b'] }, { tags: ['c', 'a'] }])

    expect(result).toEqual(['a', 'b', 'c'])
  })

  it('ignores falsy or empty tags', () => {
    const result = collectAvailableTags([{ tags: ['a', ' '] }, { tags: null }, {}])

    expect(result).toEqual(['a'])
  })
})
