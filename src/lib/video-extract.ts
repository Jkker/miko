import { createServerFn } from '@tanstack/react-start'
import { Innertube } from 'youtubei.js'

export interface VideoExtractionResult {
  status: 'success' | 'error'
  html?: string
  title?: string
  description?: string
  duration?: number
  uploader?: string
  thumbnailUrl?: string
  subtitles?: {
    plaintext: string
    timestamped: string
  }
  error?: string
}

/**
 * Extract video metadata and subtitles using youtubei.js
 * Works directly in Cloudflare Workers - no external server needed
 */
export const extractVideoMetadata = createServerFn({ method: 'POST' })
  .inputValidator((data: { url: string; extractSubtitles?: boolean }) => data)
  .handler(async ({ data }): Promise<VideoExtractionResult> => {
    const { url, extractSubtitles = true } = data

    try {
      console.log(`[video-extract] Processing: ${url}`)

      // Initialize Innertube client
      const youtube = await Innertube.create({
        cache: undefined, // Disable cache for serverless
      })

      // Extract video ID from URL
      const videoId = extractVideoId(url)
      if (!videoId) {
        return {
          status: 'error',
          error: 'Invalid YouTube URL',
        }
      }

      // Get video info
      const info = await youtube.getInfo(videoId)
      const videoDetails = info.basic_info

      // Build HTML content
      const html = buildVideoHTML(videoDetails)

      // Extract subtitles if requested
      let subtitles: { plaintext: string; timestamped: string } | undefined
      if (extractSubtitles && info.captions) {
        try {
          subtitles = await extractVideoSubtitles(info)
        } catch (err) {
          console.warn('[video-extract] Subtitle extraction failed:', err)
          // Continue without subtitles
        }
      }

      return {
        status: 'success',
        html,
        title: videoDetails.title || undefined,
        description: videoDetails.short_description || undefined,
        duration: videoDetails.duration || undefined,
        uploader: videoDetails.author || undefined,
        thumbnailUrl: videoDetails.thumbnail?.[0]?.url || undefined,
        subtitles,
      }
    } catch (error: unknown) {
      console.error('[video-extract] Error:', error)
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  })

/**
 * Extract video ID from various YouTube URL formats
 */
function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/shorts\/([^&\n?#]+)/,
  ]

  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) {
      return match[1]
    }
  }

  return null
}

/**
 * Build HTML representation of video metadata
 */
function buildVideoHTML(videoDetails: unknown): string {
  const details = videoDetails as {
    title?: string
    author?: string
    short_description?: string
    duration?: number
    view_count?: number
    publish_date?: string
    thumbnail?: Array<{ url: string }>
  }

  const title = details.title || 'Untitled Video'
  const author = details.author || 'Unknown'
  const description = details.short_description || ''
  const duration = details.duration ? formatDuration(details.duration) : 'Unknown duration'
  const views = details.view_count ? formatNumber(details.view_count) : 'Unknown views'
  const publishDate = details.publish_date || 'Unknown date'
  const thumbnailUrl = details.thumbnail?.[0]?.url || ''

  return `
<article class="video-metadata">
  <header>
    <h1>${escapeHtml(title)}</h1>
    ${thumbnailUrl ? `<img src="${escapeHtml(thumbnailUrl)}" alt="Video thumbnail" style="max-width: 100%; height: auto; border-radius: 8px; margin: 1rem 0;" />` : ''}
    <div class="video-stats" style="display: flex; gap: 1rem; margin: 1rem 0; flex-wrap: wrap;">
      <span><strong>Channel:</strong> ${escapeHtml(author)}</span>
      <span><strong>Duration:</strong> ${duration}</span>
      <span><strong>Views:</strong> ${views}</span>
      <span><strong>Published:</strong> ${publishDate}</span>
    </div>
  </header>
  
  ${description ? `<section class="description"><h2>Description</h2><p style="white-space: pre-wrap;">${escapeHtml(description)}</p></section>` : ''}
</article>
  `.trim()
}

/**
 * Extract and format subtitles
 */
async function extractVideoSubtitles(
  info: unknown,
): Promise<{ plaintext: string; timestamped: string }> {
  const videoInfo = info as {
    captions?: {
      caption_tracks: Array<{ language_code: string }>
    }
    getTranscript: () => Promise<{
      transcript?: {
        content: {
          body: {
            initial_segments: Array<{
              snippet: { text: string }
              start_ms: number
              end_ms?: number
            }>
          }
        }
      }
    }>
  }

  if (!videoInfo.captions) {
    throw new Error('No captions available')
  }

  // Try to get English captions first, fall back to any available
  const captionTrack =
    videoInfo.captions.caption_tracks.find((track) => track.language_code === 'en') ||
    videoInfo.captions.caption_tracks[0]

  if (!captionTrack) {
    throw new Error('No caption tracks available')
  }

  // Get the transcript
  const transcript = await videoInfo.getTranscript()
  if (!transcript || !transcript.transcript) {
    throw new Error('Failed to get transcript')
  }

  // Build plaintext version
  const plaintext = transcript.transcript.content.body.initial_segments
    .map((segment) => segment.snippet.text)
    .join(' ')

  // Build timestamped version (WebVTT format)
  const timestamped = buildWebVTT(transcript.transcript.content.body.initial_segments)

  return {
    plaintext,
    timestamped,
  }
}

/**
 * Build WebVTT format from transcript segments
 */
function buildWebVTT(
  segments: Array<{ snippet: { text: string }; start_ms: number; end_ms?: number }>,
): string {
  let vtt = 'WEBVTT\n\n'

  segments.forEach((segment, index: number) => {
    const startMs = segment.start_ms
    const endMs = segment.end_ms || startMs + 2000 // Default 2s if no end time
    const text = segment.snippet.text

    vtt += `${index + 1}\n`
    vtt += `${formatTimestamp(startMs)} --> ${formatTimestamp(endMs)}\n`
    vtt += `${text}\n\n`
  })

  return vtt
}

/**
 * Format milliseconds to WebVTT timestamp (HH:MM:SS.mmm)
 */
function formatTimestamp(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const milliseconds = ms % 1000

  return `${pad(hours, 2)}:${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(milliseconds, 3)}`
}

function pad(num: number, size: number): string {
  return String(num).padStart(size, '0')
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  if (hours > 0) {
    return `${hours}:${pad(minutes, 2)}:${pad(secs, 2)}`
  }
  return `${minutes}:${pad(secs, 2)}`
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`
  }
  return String(num)
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }
  return text.replace(/[&<>"']/g, (m) => map[m])
}
