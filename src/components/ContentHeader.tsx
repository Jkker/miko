import { Link } from '@tanstack/react-router'
import { ChevronLeft, FileText, Globe, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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
  return (
    <nav className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3 flex justify-between items-center shadow-sm gap-4">
      <div className="flex items-center gap-4 flex-1 min-w-0">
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

        {(title || url) && (
          <div className="flex flex-col min-w-0">
            {title && <h1 className="text-sm font-semibold truncate leading-none">{title}</h1>}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground hover:text-primary transition-colors hover:underline truncate flex items-center gap-1 mt-0.5"
              >
                <ExternalLink className="size-2.5 shrink-0" />
                {url}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground">
          <Link
            to="."
            search={(prev) => ({ ...prev, view: 'html' })}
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
            search={(prev: any) => ({ ...prev, view: 'markdown' })}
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
    </nav>
  )
}
