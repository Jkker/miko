import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ChevronLeft, FileText, Globe, ExternalLink, Calendar, Tags } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { ThemeToggle } from '#/components/ThemeToggle'
import { Tabs, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { TagSelect } from '#/components/ui/tag-select'

export function ContentHeader({
  title,
  url,
  view = 'html',
  actions,
  tags,
  onTagsChange,
  availableTags,
  createdAt,
}: {
  title?: string
  url?: string
  view?: 'markdown' | 'html'
  actions?: React.ReactNode
  tags?: string[]
  onTagsChange?: (tags: string[]) => void
  availableTags?: string[]
  createdAt?: number
}) {
  const [isHidden, setIsHidden] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let lastY = window.scrollY
    let ticking = false

    const syncScroll = () => {
      const currentY = window.scrollY
      const delta = currentY - lastY

      if (currentY <= 16) {
        setIsHidden(false)
      } else if (delta > 6) {
        setIsHidden(true)
      } else if (delta < -6) {
        setIsHidden(false)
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
    <nav
      data-hidden={isHidden}
      className={cn(
        'sticky top-0 z-20 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3 shadow-sm transition-transform duration-300 will-change-transform',
        isHidden ? '-translate-y-full' : 'translate-y-0',
      )}
    >
      <div className="flex flex-col w-full gap-3 max-w-5xl mx-auto">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 text-muted-foreground hover:text-foreground shrink-0"
            title="Back to saved items"
          >
            <Link to="/">
              <ChevronLeft className="size-4" />
              <span className="ml-1 hidden sm:inline">Back</span>
            </Link>
          </Button>

          {title ? (
            <div className="flex-1 min-w-0 pr-1">
              <h1 className="text-base font-semibold leading-tight break-words line-clamp-2">
                {title}
              </h1>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {createdAt && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" />
                {new Date(createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="hover:text-primary transition-colors hover:underline break-all max-w-xs sm:max-w-md inline-flex items-center gap-1"
              >
                <ExternalLink className="size-3 shrink-0" />
                <span className="truncate">{url.replace(/^https?:\/\/(www\.)?/, '')}</span>
              </a>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {onTagsChange && (
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <Tags className="size-3.5 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <TagSelect
                    value={tags ?? []}
                    onChange={onTagsChange}
                    availableTags={availableTags ?? []}
                    placeholder="Add tags..."
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <ThemeToggle />
              <Tabs
                value={view ?? 'html'}
                onValueChange={(next) => {
                  void navigate({
                    to: '.',
                    search: (prev: Record<string, unknown>) => ({
                      ...prev,
                      view: next as 'html' | 'markdown',
                    }),
                  })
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
              {actions}
            </div>
          </div>
        </div>
      </div>
    </nav>
  )
}
