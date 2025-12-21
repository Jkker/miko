import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ChevronLeft, FileText, Globe, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/components/ThemeToggle'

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
          >
            <Link to="/">
              <ChevronLeft className="mr-1 size-4" />
              Back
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
            <div className="inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground">
              <Link
                to="."
                search={(prev) => ({ ...prev, view: 'html' as const })}
                className={cn(
                  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
                  view === 'html'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'hover:bg-background/50 hover:text-foreground',
                )}
                title="HTML View"
              >
                <Globe className="size-4" />
                <span className="ml-2 hidden sm:inline">HTML</span>
              </Link>
              <Link
                to="."
                search={(prev) => ({ ...prev, view: 'markdown' as const })}
                className={cn(
                  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
                  view === 'markdown'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'hover:bg-background/50 hover:text-foreground',
                )}
                title="Markdown View"
              >
                <FileText className="size-4" />
                <span className="ml-2 hidden sm:inline">Markdown</span>
              </Link>
            </div>
            {actions}
          </div>
        </div>
      </div>
    </nav>
  )
}
