'use client'

import * as React from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { XIcon, PlusIcon, TagIcon } from 'lucide-react'

interface TagSelectProps {
  value: string[]
  onChange: (tags: string[]) => void
  availableTags?: string[]
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
  className?: string
}

/**
 * Creatable tag multi-select component built on Base UI Combobox.
 * Supports creating new tags and selecting from existing ones.
 *
 * @remarks
 * - Uses chips pattern for selected tags
 * - Allows creating new tags by typing
 * - Keyboard accessible (Enter to add, Backspace to remove last)
 */
export function TagSelect({
  value,
  onChange,
  availableTags = [],
  placeholder = 'Add tags...',
  disabled = false,
  autoFocus = false,
  className,
}: TagSelectProps) {
  const [inputValue, setInputValue] = React.useState('')
  const [isOpen, setIsOpen] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Merge available tags with current value to show all options
  const allTags = React.useMemo(() => {
    const tagSet = new Set([...availableTags, ...value])
    return Array.from(tagSet).sort()
  }, [availableTags, value])

  // Filter options based on input
  const filteredOptions = React.useMemo(() => {
    const query = inputValue.toLowerCase().trim()
    if (!query) return allTags.filter((tag) => !value.includes(tag))
    return allTags.filter((tag) => tag.toLowerCase().includes(query) && !value.includes(tag))
  }, [allTags, inputValue, value])

  // Check if input can create new tag
  const canCreateTag = React.useMemo(() => {
    const trimmed = inputValue.trim().toLowerCase()
    if (!trimmed) return false
    // Don't allow creating if it already exists (case-insensitive)
    return !allTags.some((tag) => tag.toLowerCase() === trimmed)
  }, [inputValue, allTags])

  const addTag = (tag: string) => {
    const trimmed = tag.trim()
    if (trimmed && !value.includes(trimmed)) {
      onChange([...value, trimmed])
    }
    setInputValue('')
    inputRef.current?.focus()
  }

  const removeTag = (tag: string) => {
    onChange(value.filter((t) => t !== tag))
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault()
      if (canCreateTag) {
        addTag(inputValue)
      } else if (filteredOptions.length > 0) {
        addTag(filteredOptions[0])
      }
    } else if (e.key === 'Backspace' && !inputValue && value.length > 0) {
      removeTag(value[value.length - 1])
    } else if (e.key === 'Escape') {
      setIsOpen(false)
      inputRef.current?.blur()
    }
  }

  // Auto-focus effect
  React.useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus()
    }
  }, [autoFocus])

  return (
    <div className={cn('relative', className)}>
      <div
        className={cn(
          'flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-sm transition-colors',
          'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20',
          disabled && 'cursor-not-allowed opacity-50',
        )}
        onClick={() => inputRef.current?.focus()}
      >
        <TagIcon className="size-4 text-muted-foreground shrink-0" />

        {/* Selected tags */}
        {value.map((tag) => (
          <Badge key={tag} variant="secondary" className="gap-1 pr-1 select-none">
            {tag}
            {!disabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  removeTag(tag)
                }}
                className="rounded-full p-0.5 hover:bg-muted-foreground/20 transition-colors"
                aria-label={`Remove ${tag} tag`}
              >
                <XIcon className="size-3" />
              </button>
            )}
          </Badge>
        ))}

        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            // Delay close to allow click on options
            setTimeout(() => setIsOpen(false), 150)
          }}
          onKeyDown={handleKeyDown}
          placeholder={value.length === 0 ? placeholder : ''}
          disabled={disabled}
          className="flex-1 min-w-[80px] bg-transparent outline-none placeholder:text-muted-foreground"
          autoFocus={autoFocus}
        />
      </div>

      {/* Dropdown */}
      {isOpen && (filteredOptions.length > 0 || canCreateTag) && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border bg-popover shadow-md animate-in fade-in-0 zoom-in-95 slide-in-from-top-2">
          <div className="max-h-60 overflow-y-auto p-1">
            {/* Create new tag option */}
            {canCreateTag && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addTag(inputValue)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer"
              >
                <PlusIcon className="size-4 text-muted-foreground" />
                Create &quot;{inputValue.trim()}&quot;
              </button>
            )}

            {/* Existing tags */}
            {filteredOptions.map((tag) => (
              <button
                key={tag}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addTag(tag)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer"
              >
                <TagIcon className="size-4 text-muted-foreground" />
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Inline tag edit button for item cards
 */
interface TagEditButtonProps {
  tags: string[]
  onTagsChange: (tags: string[]) => void
  availableTags?: string[]
  className?: string
}

export function TagEditButton({
  tags,
  onTagsChange,
  availableTags = [],
  className,
}: TagEditButtonProps) {
  const [isEditing, setIsEditing] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  // Close on click outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsEditing(false)
      }
    }

    if (isEditing) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isEditing])

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setIsEditing(!isEditing)
        }}
        className="shrink-0"
        aria-label="Edit tags"
      >
        <TagIcon className="size-4" />
      </Button>

      {isEditing && (
        <div
          className="absolute right-0 top-full mt-1 z-50 w-64"
          onClick={(e) => e.stopPropagation()}
        >
          <TagSelect
            value={tags}
            onChange={onTagsChange}
            availableTags={availableTags}
            autoFocus
            placeholder="Add or create tags..."
          />
        </div>
      )}
    </div>
  )
}
