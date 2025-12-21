import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ChevronLeft, FileText, Globe, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

export function ContentHeader({
  title,
  url,
  view = 'html',
  actions,
}: {
  title?: string
  url?: string
  view?: 'markdown' | 'html'
  actions?: React.ReactNode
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
        'sticky top-0 z-20 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3 shadow-sm gap-3 transition-transform duration-300 will-change-transform',
        isHidden ? '-translate-y-full' : 'translate-y-0',
      )}
    >
      <div className="flex flex-col w-full gap-2">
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
            <div className="flex-1 min-w-0 max-h-[3.1rem] overflow-y-auto pr-1">
              <p className="text-base font-semibold leading-tight break-words">{title}</p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-muted-foreground hover:text-primary transition-colors hover:underline break-all max-w-full inline-flex items-center gap-1"
            >
              <ExternalLink className="size-3 shrink-0" />
              {url}
            </a>
          )}

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Tabs
              value={view ?? 'html'}
              onValueChange={(next: 'html' | 'markdown') =>
                navigate({
                  to: '.',
                  search: (prev) => ({ ...prev, view: next }),
                })
              }
            >
              <TabsList className="bg-muted/70 dark:bg-muted/40">
                <TabsTrigger
                  value="html"
                  title="HTML view"
                  className="gap-1.5 px-2.5 sm:px-3"
                >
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
    </nav>
  )
}
