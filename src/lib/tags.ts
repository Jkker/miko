export interface TaggedEntity {
  tags?: string[] | null
}

export function collectAvailableTags(items?: TaggedEntity[]): string[] {
  if (!items?.length) return []

  const tagSet = new Set<string>()

  for (const item of items) {
    if (!item.tags) continue
    for (const tag of item.tags) {
      const normalizedTag = tag.trim()
      if (normalizedTag) {
        tagSet.add(normalizedTag)
      }
    }
  }

  return Array.from(tagSet).toSorted((a, b) => a.localeCompare(b))
}
