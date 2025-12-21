import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useDeferredValue, useMemo } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { collection, commands, type Item } from '#/lib/db'
import { cn } from '#/lib/utils'
import {
  createSearchIndex,
  searchItems,
  highlightText,
  getMatchIndices,
  type SearchResult,
} from '#/lib/search'
import { HighlightedText } from '#/components/HighlightedText'
import { TagFilter, extractTags } from '#/components/TagFilter'
import { TagEditButton } from '#/components/ui/tag-select'
import { InstallPWA } from '#/components/InstallPWA'
import { Badge } from '#/components/ui/badge'
import { Input } from '#/components/ui/input'
import { Button } from '#/components/ui/button'
import { Search, Plus, Trash2, Settings } from 'lucide-react'
import { toast } from 'sonner'
import { ThemeToggle } from '#/components/ThemeToggle'

export const Route = createFileRoute('/')({ component: Home })

type SortOption = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'

function isSortOption(v: string): v is SortOption {
  return v === 'date-desc' || v === 'date-asc' || v === 'title-asc' || v === 'title-desc'
}

function Home() {
  const [searchQuery, setSearchQuery] = useState('')
  const [sort, setSort] = useState<SortOption>('date-desc')
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  // Use deferred value for real-time search without debouncing
  const deferredSearchQuery = useDeferredValue(searchQuery)

  const { data: items } = useLiveQuery((q) =>
    q.from({ i: collection }).orderBy(({ i }) => i.createdAt, 'desc'),
  )

  // Extract all unique tags from items
  const allTags = useMemo(() => extractTags(items), [items])

  // Create search index
  const searchIndex = useMemo(() => createSearchIndex(items), [items])

  // Perform search and filter
  const displayItems = useMemo(() => {
    let results: Array<{ item: Item; searchResult?: SearchResult<Item> }>

    // Apply search if query exists
    if (deferredSearchQuery.trim()) {
      const searchResults = searchItems(searchIndex, deferredSearchQuery)
      results = searchResults.map((sr) => ({ item: sr.item, searchResult: sr }))
    } else {
      results = items.map((item) => ({ item }))
    }

    // Apply tag filter
    if (selectedTags.length > 0) {
      results = results.filter(({ item }) => selectedTags.every((tag) => item.tags?.includes(tag)))
    }

    // Apply sorting
    results.sort((a, b) => {
      switch (sort) {
        case 'date-desc':
          return b.item.createdAt - a.item.createdAt
        case 'date-asc':
          return a.item.createdAt - b.item.createdAt
        case 'title-asc':
          return (a.item.title ?? '').localeCompare(b.item.title ?? '')
        case 'title-desc':
          return (b.item.title ?? '').localeCompare(a.item.title ?? '')
        default:
          return 0
      }
    })

    return results
  }, [items, deferredSearchQuery, searchIndex, selectedTags, sort])

  const handleTagSelect = (tag: string) => {
    setSelectedTags((prev) => [...prev, tag])
  }

  const handleTagDeselect = (tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t !== tag))
  }

  const handleClearTags = () => {
    setSelectedTags([])
  }

  const handleUpdateItemTags = async (itemId: string, newTags: string[]) => {
    await commands.updateItemTags(itemId, newTags)
  }

  const handleDeleteItem = async (itemId: string) => {
    try {
      await commands.deleteItem(itemId)
      toast.success('Article deleted')
    } catch {
      toast.error('Failed to delete article')
    }
  }

  const isSearching = searchQuery !== deferredSearchQuery

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex justify-between items-center flex-wrap gap-3">
            <h1 className="text-2xl font-bold text-foreground">miko</h1>
            <div className="flex gap-2 items-center">
              <ThemeToggle />
              <InstallPWA />
              <Button asChild variant="ghost" size="icon" title="Settings">
                <Link to="/settings">
                  <Settings className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/ingest" title="Add content">
                  <Plus className="size-4" />
                  <span className="ml-1 hidden sm:inline">Add</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Search */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Search title, tags, or content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={cn('pl-9 transition-opacity', isSearching && 'opacity-70')}
              />
            </div>

            {/* Sort dropdown */}
            <select
              className="px-3 py-1.5 border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring focus:outline-none"
              value={sort}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                const v = e.target.value
                if (isSortOption(v)) {
                  setSort(v)
                }
              }}
            >
              <option value="date-desc">Newest</option>
              <option value="date-asc">Oldest</option>
              <option value="title-asc">Title A-Z</option>
              <option value="title-desc">Title Z-A</option>
            </select>
          </div>

          {/* Tag Filter */}
          {allTags.length > 0 && (
            <TagFilter
              tags={allTags}
              selectedTags={selectedTags}
              onTagSelect={handleTagSelect}
              onTagDeselect={handleTagDeselect}
              onClearAll={handleClearTags}
            />
          )}
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto md:p-4">
        <div className="flex flex-col">
          {displayItems.map(({ item, searchResult }) => (
            <ItemCard
              key={item.id}
              item={item}
              searchResult={searchResult}
              allTags={allTags}
              onTagsChange={(tags) => handleUpdateItemTags(item.id, tags)}
              onDelete={handleDeleteItem}
            />
          ))}

          {displayItems.length === 0 && (
            <div className="mx-4 text-center text-muted-foreground py-20 bg-card rounded-xl border border-dashed">
              {searchQuery || selectedTags.length > 0 ? (
                <>
                  <p>No items match your search.</p>
                  <p className="text-sm mt-2">Try different keywords or filters.</p>
                </>
              ) : (
                <>
                  <p>No items saved yet.</p>
                  <p className="text-sm mt-2">Share a URL with this app to save it.</p>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

interface ItemCardProps {
  item: Item
  searchResult?: SearchResult<Item>
  allTags: string[]
  onTagsChange: (tags: string[]) => void
  onDelete: (id: string) => void
}

function ItemCard({ item, searchResult, allTags, onTagsChange, onDelete }: ItemCardProps) {
  // Get highlight segments if we have search results
  const titleSegments = useMemo(() => {
    if (!searchResult || !item.title) return [{ text: item.title ?? '', highlight: false }]
    const indices = getMatchIndices(searchResult.matches, 'title')
    return highlightText(item.title, indices)
  }, [searchResult, item.title])

  const excerptSegments = useMemo(() => {
    if (!searchResult || !item.excerpt) return [{ text: item.excerpt ?? '', highlight: false }]
    const indices = getMatchIndices(searchResult.matches, 'excerpt')
    return highlightText(item.excerpt, indices)
  }, [searchResult, item.excerpt])

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (confirm(`Delete "${item.title}"?`)) {
      onDelete(item.id)
    }
  }

  return (
    <article className="group relative flex flex-col bg-card hover:bg-accent/5 transition-colors border-b last:border-0 md:border md:rounded-2xl md:shadow-sm md:hover:shadow-md md:hover:border-primary/20 overflow-hidden">
      <Link to="/$id" params={{ id: item.id }} className="flex flex-col p-4 md:p-5 h-full">
        <div className="flex justify-between items-start gap-4 mb-2">
          <h2 className="text-base md:text-lg font-bold text-foreground line-clamp-2 leading-snug flex-1">
            <HighlightedText segments={titleSegments} />
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            <TagEditButton
              tags={item.tags ?? []}
              onTagsChange={onTagsChange}
              availableTags={allTags}
              className="size-8 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive md:opacity-0 md:group-hover:opacity-100 transition-opacity"
              onClick={handleDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>

        {item.excerpt && (
          <p className="text-muted-foreground text-sm line-clamp-2 md:line-clamp-3 mb-4 leading-relaxed">
            <HighlightedText segments={excerptSegments} />
          </p>
        )}

        <div className="mt-auto flex flex-col gap-3">
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="text-[10px] md:text-xs font-medium px-2 py-0 h-5 bg-muted/50 border-none text-muted-foreground"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-3 text-[10px] md:text-xs text-muted-foreground font-medium">
              <span>
                {new Date(item.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: item.createdAt < Date.now() - 31536000000 ? 'numeric' : undefined,
                })}
              </span>
              {item.url && (
                <span className="truncate max-w-30 md:max-w-50">
                  {new URL(item.url).hostname.replace(/^www\./, '')}
                </span>
              )}
            </div>

            <div
              className={cn(
                'size-2 rounded-full',
                item.status === 'saved'
                  ? 'bg-green-500'
                  : item.status === 'failed'
                    ? 'bg-red-500'
                    : 'bg-yellow-500',
              )}
              title={item.status}
            />
          </div>
        </div>
      </Link>
    </article>
  )
}
