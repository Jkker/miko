import * as React from 'react'
import { cn } from '#/lib/utils'

interface HighlightedTextProps {
  segments: Array<{ text: string; highlight: boolean }>
  highlightClassName?: string
  className?: string
}

/**
 * Renders text with highlighted segments from Fuse.js search results
 */
export function HighlightedText({
  segments,
  highlightClassName = 'bg-yellow-200 dark:bg-yellow-800/50 rounded-sm px-0.5',
  className,
}: HighlightedTextProps) {
  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.highlight ? (
          <mark key={index} className={cn('text-inherit', highlightClassName)}>
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </span>
  )
}
