import { forageWithProgress, type ForageStatus } from '#/lib/forage'
import { commands, queries } from '#/lib/db'
import type { IngestParams, IngestResult } from '#/lib/types'

export async function ingest(
  { url, text, title }: IngestParams,
  onProgress?: (status: ForageStatus) => void,
): Promise<IngestResult> {
  let targetUrl = url || ''
  let targetTitle = title || 'Untitled'

  let content = text || ''
  let markdown = text || ''
  let excerpt = ''
  const fetchedAt = Date.now()
  let source: { providerId: string; providerName: string } | undefined
  let subtitles: { plaintext: string; timestamped: string } | undefined

  // 1. Fetch content if URL is provided
  if (url) {
    targetUrl = url

    const data = await forageWithProgress(targetUrl, onProgress)
    content = data.content
    markdown = data.markdown
    excerpt = data.excerpt || ''
    source = { providerId: data.providerId, providerName: data.source }
    subtitles = data.subtitles
    if (data.title && !title) {
      targetTitle = data.title
    }
  }

  // 2. idempotent check
  const baseSlug = slugify(targetTitle) || 'untitled'
  const existingItem = await queries.getItemById(baseSlug)

  if (existingItem && existingItem.html === content && existingItem.markdown === markdown) {
    return {
      id: existingItem.id,
      title: existingItem.title,
      url: existingItem.url,
      html: existingItem.html,
      markdown: existingItem.markdown,
      message: 'Item already exists with same content.',
      source: existingItem.source,
    }
  }

  // 3. Generate robust ID (handles both fresh insert and content-change collision)
  const id = generateRobustSlug(targetTitle, fetchedAt, await queries.getAllIds())

  // 4. Save
  const newItem = {
    id,
    url: targetUrl,
    title: targetTitle,
    html: content,
    markdown,
    excerpt,
    fetchedAt,
    createdAt: fetchedAt,
    status: 'saved' as const,
    tags: [],
    category: 'unknown' as const,
    source,
    ...(subtitles ? { subtitles } : {}),
  }

  await commands.saveItem(newItem)

  return {
    id: newItem.id,
    title: newItem.title,
    url: newItem.url,
    html: newItem.html,
    markdown: newItem.markdown,
    message: existingItem ? 'Content changed. Created new version.' : undefined,
    source,
  }
}
export const slugify = (text: string) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/[^\w-]+/g, '') // Remove all non-word chars
    .replace(/--+/g, '-') // Replace multiple - with single -

/**
 * Generates a robust, unique slug.
 *
 * Algorithm:
 * 1. Base slug = slugify(title).
 * 2. If base slug is unique, return it.
 * 3. If collision, create a composite string: slugify(title + '-' + fetchedAtDate).
 * 4. Find the shortest contiguous substring of this composite string (starting from the beginning)
 *    that is unique among existing IDs.
 * 5. If strictly needed unique substring is longer than reasonable limit, fall back to full composite.
 */

export function generateRobustSlug(
  title: string,
  fetchedAt: number,
  existingIds: Set<string>,
): string {
  const baseSlug = slugify(title) || 'untitled'
  if (!existingIds.has(baseSlug)) {
    return baseSlug
  }

  // Collision detected. Use Title + Date strategy.
  // Format: YYYY-MM-DD-HH-MM-SS
  const dateStr = new Date(fetchedAt)
    .toISOString()
    .replace(/\.\d+Z$/, '') // Remove ms and timezone Z
    .replace(/[:T]/g, '-') // Replace T and : with -

  // Note: We use the existing slugify logic which might strip some chars,
  // but dateStr only has numbers and dashes, so it's safe.
  const compositeSource = slugify(`${title}-${dateStr}`)

  // Find shortest unique prefix of compositeSource that isn't in IDs
  // We start checking from length = baseSlug.length + 1 to avoid re-checking baseSlug failure
  // (unless baseSlug was a prefix of composite? yes it is).
  // We want to append minimum chars.
  for (let i = baseSlug.length + 1; i <= compositeSource.length; i++) {
    const candidate = compositeSource.slice(0, i)
    // Avoid slugs ending with - (ugly)
    if (candidate.endsWith('-')) {
      continue
    }

    if (!existingIds.has(candidate)) {
      return candidate
    }
  }

  // Fallback (extremely unlikely unless 100% duplicate title+time down to second)
  return `${compositeSource}-${crypto.randomUUID().slice(0, 6)}`
}
