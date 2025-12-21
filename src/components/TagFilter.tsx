import * as React from 'react'
import { cn } from '#/lib/utils'
import { Badge } from '#/components/ui/badge'
import { XIcon } from 'lucide-react'

interface TagFilterProps {
  tags: string[]
  selectedTags: string[]
  onTagSelect: (tag: string) => void
  onTagDeselect: (tag: string) => void
  onClearAll?: () => void
  className?: string
}

/**
 * Horizontally scrollable tag filter bar for mobile-first filtering.
 * Supports touch scrolling and shows selected state.
 */
export function TagFilter({
  tags,
  selectedTags,
  onTagSelect,
  onTagDeselect,
  onClearAll,
  className,
}: TagFilterProps) {
  if (tags.length === 0) return null

  const handleTagClick = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onTagDeselect(tag)
    } else {
      onTagSelect(tag)
    }
  }

  return (
    <div className={cn('relative', className)}>
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 -mb-1 px-1 -mx-1 snap-x snap-mandatory touch-pan-x">
        {/* Clear all button */}
        {selectedTags.length > 0 && onClearAll && (
          <button
            onClick={onClearAll}
            className="shrink-0 snap-start flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <XIcon className="size-3" />
            Clear
          </button>
        )}

        {/* Tag chips */}
        {tags.map((tag) => {
          const isSelected = selectedTags.includes(tag)
          return (
            <button key={tag} onClick={() => handleTagClick(tag)} className="snap-start shrink-0">
              <Badge
                variant={isSelected ? 'default' : 'outline'}
                className={cn(
                  'cursor-pointer transition-all select-none',
                  isSelected && 'ring-2 ring-primary/20',
                )}
              >
                {tag}
                {isSelected && <XIcon className="size-3 ml-1 -mr-0.5" />}
              </Badge>
            </button>
          )
        })}
      </div>

      {/* Fade indicators for scroll overflow */}
      <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-background to-transparent pointer-events-none opacity-0 sm:hidden" />
      <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-background to-transparent pointer-events-none opacity-0 sm:hidden" />
    </div>
  )
}

/**
 * Extract unique tags from items array
 */
export function extractTags(items: Array<{ tags?: string[] }>): string[] {
  const tagSet = new Set<string>()
  for (const item of items) {
    if (item.tags) {
      for (const tag of item.tags) {
        tagSet.add(tag)
      }
    }
  }
  return Array.from(tagSet).toSorted()
}
