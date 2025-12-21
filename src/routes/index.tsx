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
import { Search, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ThemeToggle } from '#/components/ThemeToggle'

export const Route = createFileRoute('/')({ component: Home })

type SortOption = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'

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
              onChange={(e) => setSort(e.target.value as SortOption)}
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
      <main className="max-w-4xl mx-auto p-4">
        <div className="grid gap-4 md:grid-cols-2">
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
            <div className="col-span-full text-center text-muted-foreground py-20 bg-card rounded-xl border border-dashed">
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
    <div className="relative group">
      <Link
        to="/$id"
        params={{ id: item.id }}
        className="block p-5 bg-card rounded-xl shadow-sm border border-border hover:shadow-md hover:border-primary/20 transition-all overflow-hidden"
      >
        <h2 className="text-lg font-bold mb-2 text-foreground line-clamp-2 pr-16 break-words">
          <HighlightedText segments={titleSegments} />
        </h2>

        <p className="text-muted-foreground text-sm mb-3 line-clamp-3">
          <HighlightedText segments={excerptSegments} />
        </p>

        {/* Tags */}
        {item.tags && item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3 overflow-hidden max-h-14">
            {item.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs truncate max-w-[120px]">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex justify-between items-center text-xs">
          <span className="text-muted-foreground">
            {new Date(item.createdAt).toLocaleDateString()}
          </span>
          <span
            className={cn(
              'px-2 py-1 rounded-full font-medium',
              item.status === 'saved'
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : item.status === 'failed'
                  ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                  : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
            )}
          >
            {item.status}
          </span>
        </div>
      </Link>

      {/* Action buttons */}
      <div className="absolute top-3 right-3 flex gap-1">
        <TagEditButton tags={item.tags ?? []} onTagsChange={onTagsChange} availableTags={allTags} />
        <Button
          variant="ghost"
          size="icon"
          className="size-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={handleDelete}
          title="Delete article"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  )
}
