import { useLiveQuery } from '@tanstack/react-db'
import { collection, commands } from '#/lib/db'
import DOMPurify from 'dompurify'
import { Button } from '#/components/ui/button'
import { SummarySection } from '#/components/SummarySection'
import { toast } from 'sonner'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ChevronLeft, FileText, Globe, ExternalLink, Calendar, Trash2, X, Copy } from 'lucide-react'
import { cn } from '#/lib/utils'
import { ThemeToggle } from '#/components/ThemeToggle'
import { Tabs, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { TagSelect } from '#/components/ui/tag-select'
import { simplifyURL } from '#/utils/url'

interface ItemViewProps {
  id: string
  title: string
  url?: string
  html?: string
  markdown?: string
  createdAt: number
  tags: string[]
  view: 'markdown' | 'html'
  isIngesting?: boolean
  onDelete?: () => void
  source?: {
    providerId: string
    providerName: string
  }
  summary?: {
    text: string
    generatedAt: number
    provider: string
  }
}

export function ItemView({
  id,
  title,
  url,
  html,
  markdown,
  createdAt,
  tags,
  view,
  isIngesting = false,
  onDelete,
  source,
  summary,
}: ItemViewProps) {
  const navigate = useNavigate()
  const [isDeleting, setIsDeleting] = useState(false)
  const [headerHidden, setHeaderHidden] = useState(false)

  const tagsQuery = useLiveQuery((q) =>
    q
      .from({ i: collection })
      .select(({ i }) => ({ tags: i.tags }))
      .orderBy(({ i }) => i.createdAt, 'desc')
      .distinct(),
  )

  const handleDelete = async () => {
    if (!isIngesting && !confirm('Are you sure you want to delete this article?')) return

    setIsDeleting(true)
    try {
      await commands.deleteItem(id)
      if (onDelete) {
        onDelete()
      } else {
        toast.success(isIngesting ? 'Content deleted' : 'Article deleted')
        void navigate({ to: '/' })
      }
    } catch {
      toast.error('Failed to delete content')
      setIsDeleting(false)
    }
  }

  const handleCopy = async () => {
    const content = view === 'markdown' ? markdown : html
    if (content) {
      try {
        await navigator.clipboard.writeText(content)
        toast.success(`${view === 'markdown' ? 'Markdown' : 'HTML'} copied to clipboard`)
      } catch {
        toast.error('Failed to copy content')
      }
    }
  }

  const onTagsChange = async (newTags: string[]) => {
    try {
      await commands.updateItemTags(id, newTags)
    } catch {
      toast.error('Failed to update tags')
    }
  }

  useEffect(() => {
    let lastY = window.scrollY
    let ticking = false

    const syncScroll = () => {
      const currentY = window.scrollY
      const delta = currentY - lastY

      if (currentY <= 16) {
        setHeaderHidden(false)
      } else if (delta > 6) {
        setHeaderHidden(true)
      } else if (delta < -6) {
        setHeaderHidden(false)
      }

      lastY = currentY
      ticking = false
    }

    const handleScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(syncScroll)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-background pb-20 flex flex-col">
      <nav
        data-hidden={headerHidden}
        className={cn(
          'sticky top-0 z-20 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3 shadow-sm transition-transform duration-300 will-change-transform',
          headerHidden ? '-translate-y-full' : 'translate-y-0',
        )}
      >
        <div className="flex flex-col w-full gap-3 max-w-5xl mx-auto">
          <div className="flex gap-2 items-center">
            <Button
              variant="ghost"
              size="icon-sm"
              asChild
              className="-ml-2"
              title="Back to saved items"
            >
              <Link to="/">
                <ChevronLeft className="size-4" />
                <span className="ml-1 hidden sm:inline">Back</span>
              </Link>
            </Button>

            {title ? (
              <div className="flex-1 min-w-0 pr-1">
                <h1 className="text-base font-semibold leading-tight wrap-break-word line-clamp-2">
                  {title}
                </h1>
              </div>
            ) : null}
            <ThemeToggle />
          </div>

          {url && (
            <div className="flex flex-col gap-1">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="px-1 hover:text-primary transition-colors hover:underline break-all max-w-xs sm:max-w-md inline-flex items-center gap-1 text-xs text-muted-foreground"
              >
                <ExternalLink className="size-3 shrink-0" />
                <span className="truncate">{simplifyURL(url)}</span>
              </a>
              {source && (
                <span className="px-1 text-xs text-muted-foreground/70 italic">
                  Fetched via {source.providerName}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 w-full">
            <Tabs
              value={view ?? 'html'}
              onValueChange={(next) => {
                void navigate({ to: '.', search: { view: next } as Record<string, string> })
              }}
            >
              <TabsList className="bg-muted/70 dark:bg-muted/40">
                <TabsTrigger value="html" title="HTML view" className="gap-1.5 px-2.5 sm:px-3">
                  <Globe className="size-4" />
                  <span className="hidden sm:inline">HTML</span>
                </TabsTrigger>
                <TabsTrigger
                  value="markdown"
                  title="Markdown view"
                  className="gap-1.5 px-2.5 sm:px-3"
                >
                  <FileText className="size-4" />
                  <span className="hidden sm:inline">Markdown</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" size="sm" onClick={handleCopy} title="Copy content">
              <Copy className="size-4" />
              <span className="ml-1 hidden sm:inline">Copy</span>
            </Button>
            {createdAt && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mr-auto">
                <Calendar className="size-3" />
                {new Date(createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              title={isIngesting ? 'Cancel and delete content' : 'Delete article'}
            >
              {isIngesting ? <X className="size-4" /> : <Trash2 className="size-4" />}
              <span className="ml-1 hidden sm:inline">
                {isDeleting ? 'Deleting...' : isIngesting ? 'Cancel' : 'Delete'}
              </span>
            </Button>
          </div>
          {onTagsChange && (
            <TagSelect
              value={tags}
              onChange={onTagsChange}
              availableTags={tagsQuery.data.flatMap((t) => t.tags ?? [])}
              placeholder="Add tags..."
            />
          )}
        </div>
      </nav>
      <main className="p-4 container overflow-hidden space-y-4">
        {/* AI Summary Section */}
        {markdown && (
          <SummarySection itemId={id} title={title} content={markdown} existingSummary={summary} />
        )}

        {/* Content */}
        {view === 'markdown' ? (
          <pre
            aria-label={title}
            className="text-sm font-mono leading-relaxed whitespace-pre-wrap text-foreground/90 wrap-break-word"
          >
            {markdown}
          </pre>
        ) : (
          html && (
            <article
              aria-label={title}
              className="
            prose dark:prose-invert 
            prose-a:text-primary prose-a:no-underline hover:prose-a:underline
            prose-a:wrap-break-word prose-pre:whitespace-pre-wrap prose-pre:wrap-break-word
            prose-img:rounded-lg prose-img:mx-auto prose-code:wrap-break-word
            wrap-break-word
          "
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }}
            />
          )
        )}
      </main>
    </div>
  )
}
