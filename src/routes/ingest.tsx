import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { type } from 'arktype'
import { ingest, type IngestResult } from '#/lib/ingest'
import { Skeleton } from '#/components/ui/skeleton'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { toast } from 'sonner'
import { Content } from '#/components/Content'
import { commands, allTagsQuery } from '#/lib/db'
import { useState, useEffect, useRef } from 'react'
import { ContentHeader } from '#/components/ContentHeader'
import { TagSelect } from '#/components/ui/tag-select'
import { type ForageStatus } from '#/lib/forage'
import { cn, normalizeUrl } from '#/lib/utils'
import { Loader2, Check, X, Globe, Server, FileText, Link2, ChevronDown, Bug } from 'lucide-react'
import { useLiveQuery } from '@tanstack/react-db'
import { collectAvailableTags } from '#/lib/tags'

/** Reusable home link button */
function GoHomeButton({ variant = 'outline' }: { variant?: 'outline' | 'default' }) {
  return (
    <Button variant={variant} asChild>
      <Link to="/">Go Home</Link>
    </Button>
  )
}

export const Route = createFileRoute('/ingest')({
  component: IngestRoute,
  // Accepts: URL (validated or auto-prefixed), plain text, or show manual input
  validateSearch: type({
    url: 'string?',
    text: 'string?',
    title: 'string?',
    view: "'markdown' | 'html'?",
  }),
})

function IngestRoute() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { view, url: rawUrl, text, title } = search

  // Normalize the URL (add protocol if missing)
  const normalizedUrl = normalizeUrl(rawUrl || text || '')
  const hasValidInput = normalizedUrl || text

  const [isDeleted, setIsDeleted] = useState(false)
  const [forageStatus, setForageStatus] = useState<ForageStatus>({ phase: 'idle' })
  const [tags, setTags] = useState<string[]>([])
  const [manualUrl, setManualUrl] = useState('')
  const urlInputRef = useRef<HTMLInputElement>(null)

  // Build params with normalized URL
  const ingestParams = {
    ...(normalizedUrl ? { url: normalizedUrl } : {}),
    ...(text ? { text } : {}),
    ...(title ? { title } : {}),
  }

  // Fetch available tags using live query
  const { data: tagsData } = useLiveQuery(allTagsQuery)
  const availableTags = collectAvailableTags(tagsData)

  // Check clipboard for URL on mount if no input provided
  useEffect(() => {
    const checkClipboard = async () => {
      try {
        // Only check if clipboard API is available and we have permission
        if (!navigator.clipboard?.readText) return

        const clipText = await navigator.clipboard.readText()
        const normalized = normalizeUrl(clipText)

        if (normalized) {
          // Auto-navigate to ingest with the clipboard URL
          // Note: We don't check if URL exists in DB here to keep it simple
          // The user can cancel if they don't want to save it
          toast.info('URL found in clipboard', {
            description: 'Saving content from clipboard...',
            action: {
              label: 'Cancel',
              onClick: () => void navigate({ to: '/' }),
            },
          })
          void navigate({ to: '/ingest', search: { url: normalized } })
        }
      } catch {
        // Clipboard access denied or failed - silently ignore
      }
    }

    if (!hasValidInput) {
      void checkClipboard()
    }
  }, [hasValidInput, navigate])

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeUrl(manualUrl)
    if (normalized) {
      void navigate({ to: '/ingest', search: { url: normalized } })
    } else {
      toast.error('Invalid URL', { description: 'Please enter a valid URL' })
    }
  }

  const shouldFetchContent = !isDeleted && Boolean(hasValidInput)

  const { isLoading, isError, error, refetch, data } = useQuery({
    queryKey: ['ingest', ingestParams],
    queryFn: async () => ingest(ingestParams, setForageStatus),
    retry: 1,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    enabled: shouldFetchContent,
  })

  const shouldShowTagEditor = Boolean(data && !isDeleted)

  const handleTagsChange = async (newTags: string[]) => {
    setTags(newTags)
    if (data) {
      const result = data as IngestResult
      await commands.updateItemTags(result.id, newTags)
    }
  }

  const handleCancel = async () => {
    if (data) {
      const result = data as IngestResult
      try {
        await commands.deleteItem(result.id)
        setIsDeleted(true)
        toast.info('Content deleted', {
          description: 'The ingested content has been removed.',
        })
      } catch {
        toast.error('Failed to delete content')
      }
    }
  }

  const renderProgress = () => {
    if (forageStatus.phase === 'idle') return null

    return (
      <div className="mb-6 p-4 bg-card rounded-lg border">
        <h3 className="text-sm font-medium mb-3">Fetching Content</h3>
        <div className="space-y-2">
          {/* Local Fetch Status */}
          <StatusRow
            label="Local Fetch"
            icon={<Globe className="size-4" />}
            status={
              forageStatus.phase === 'fetching'
                ? forageStatus.localFetch
                : forageStatus.phase === 'complete' && forageStatus.source === 'local'
                  ? 'success'
                  : forageStatus.phase === 'complete'
                    ? 'skipped'
                    : forageStatus.phase === 'failed'
                      ? 'failed'
                      : 'pending'
            }
          />

          {/* Playwright Status */}
          <StatusRow
            label="Playwright"
            icon={<Server className="size-4" />}
            status={
              forageStatus.phase === 'fetching'
                ? forageStatus.playwright
                : forageStatus.phase === 'complete' && forageStatus.source === 'playwright'
                  ? 'success'
                  : forageStatus.phase === 'complete'
                    ? 'skipped'
                    : forageStatus.phase === 'failed'
                      ? 'failed'
                      : 'pending'
            }
          />

          {/* Parsing Status */}
          {(forageStatus.phase === 'parsing' || forageStatus.phase === 'complete') && (
            <StatusRow
              label="Parsing"
              icon={<FileText className="size-4" />}
              status={forageStatus.phase === 'parsing' ? 'pending' : 'success'}
            />
          )}
        </div>

        {forageStatus.phase === 'complete' && (
          <p className="text-xs text-muted-foreground mt-3">
            Content fetched via {forageStatus.source === 'local' ? 'direct request' : 'Playwright'}
          </p>
        )}
      </div>
    )
  }

  const renderContent = () => {
    if (isDeleted) {
      return (
        <div className="p-6 max-w-md mx-auto text-center">
          <h2 className="text-xl font-bold text-foreground mb-4">Content Deleted</h2>
          <div className="space-x-2">
            <GoHomeButton />
            <Button onClick={() => window.location.reload()}>Try Again</Button>
          </div>
        </div>
      )
    }

    if (isLoading) {
      return (
        <div className="max-w-4xl mx-auto space-y-6 pt-8">
          {renderProgress()}
          <div className="flex justify-between items-center">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-10 w-24" />
          </div>
          <Skeleton className="h-[60vh] w-full rounded-xl" />
        </div>
      )
    }

    if (isError) {
      return (
        <div className="max-w-md mx-auto pt-12">
          {renderProgress()}
          <div className="p-6 text-center">
            <h2 className="text-xl font-bold text-destructive mb-2">Ingestion Failed</h2>
            <p className="text-muted-foreground mb-4">{error?.message || 'Unknown error'}</p>
            <div className="space-x-2">
              <GoHomeButton />
              <Button onClick={() => refetch()}>Retry</Button>
            </div>
          </div>
        </div>
      )
    }

    if (data) {
      const result = data as IngestResult
      return (
        <div className="space-y-4">
          {/* Tag Editor */}
          {shouldShowTagEditor && (
            <div className="max-w-4xl mx-auto space-y-2">
              <label className="text-sm font-medium">Tags</label>
              <TagSelect
                value={tags}
                onChange={handleTagsChange}
                availableTags={availableTags}
                autoFocus
                placeholder="Add tags to organize this content..."
              />
            </div>
          )}

          {/* Debug Info Accordion */}
          <DebugAccordion
            rawUrl={rawUrl}
            normalizedUrl={normalizedUrl}
            text={text}
            title={title}
            result={result}
            forageStatus={forageStatus}
          />

          <Content
            title={result.title}
            url={result.url}
            html={result.html}
            markdown={result.markdown}
            view={view}
          />
        </div>
      )
    }

    // No valid params - show manual input form
    return (
      <div className="p-6 max-w-md mx-auto pt-12">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/10 mb-4">
            <Link2 className="size-8 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Add Content</h2>
          <p className="text-muted-foreground">
            Enter a URL to save for later, or share a link with this app.
          </p>
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="relative">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              ref={urlInputRef}
              type="text"
              placeholder="https://example.com or example.com"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              className="pl-10"
              autoFocus
            />
          </div>
          <div className="flex gap-2">
            <GoHomeButton />
            <Button type="submit" className="flex-1" disabled={!manualUrl.trim()}>
              Save Content
            </Button>
          </div>
        </form>
      </div>
    )
  }

  const ingestResult = data as IngestResult | undefined

  return (
    <div className="min-h-screen bg-background pb-20">
      <ContentHeader
        title={ingestResult?.title}
        url={ingestResult?.url}
        view={view ?? 'html'}
        actions={
          ingestResult && !isDeleted ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCancel}
              title="Cancel and delete content"
            >
              <X className="size-4" />
              <span className="ml-1 hidden sm:inline">Cancel</span>
            </Button>
          ) : null
        }
      />
      <main className="p-4 md:p-8 overflow-x-hidden">{renderContent()}</main>
    </div>
  )
}

interface StatusRowProps {
  label: string
  icon: React.ReactNode
  status: 'pending' | 'success' | 'failed' | 'skipped'
}

function StatusRow({ label, icon, status }: StatusRowProps) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground">{icon}</span>
      <span className="flex-1">{label}</span>
      <span
        className={cn(
          'flex items-center gap-1',
          status === 'pending' && 'text-muted-foreground',
          status === 'success' && 'text-green-600 dark:text-green-400',
          status === 'failed' && 'text-red-600 dark:text-red-400',
          status === 'skipped' && 'text-muted-foreground',
        )}
      >
        {status === 'pending' && <Loader2 className="size-4 animate-spin" />}
        {status === 'success' && <Check className="size-4" />}
        {status === 'failed' && <X className="size-4" />}
        {status === 'skipped' && <span className="text-xs">—</span>}
        <span className="capitalize">{status}</span>
      </span>
    </div>
  )
}

interface DebugAccordionProps {
  rawUrl?: string
  normalizedUrl?: string | null
  text?: string
  title?: string
  result: IngestResult
  forageStatus: ForageStatus
}

function DebugAccordion({
  rawUrl,
  normalizedUrl,
  text,
  title,
  result,
  forageStatus,
}: DebugAccordionProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="max-w-4xl mx-auto">
      <details
        className="bg-card rounded-lg border group"
        open={isOpen}
        onToggle={(e) => setIsOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary className="flex items-center gap-2 p-3 cursor-pointer select-none text-sm text-muted-foreground hover:text-foreground transition-colors list-none">
          <Bug className="size-4" />
          <span>Debug Info</span>
          <ChevronDown
            className={cn('size-4 ml-auto transition-transform', isOpen && 'rotate-180')}
          />
        </summary>
        <div className="p-4 pt-0 space-y-3 text-sm">
          <div className="grid gap-2">
            <DebugRow label="Raw URL" value={rawUrl} />
            <DebugRow label="Normalized URL" value={normalizedUrl ?? undefined} />
            <DebugRow label="Shared Text" value={text} />
            <DebugRow label="Shared Title" value={title} />
            <DebugRow label="Result ID" value={result.id} />
            <DebugRow label="Result Title" value={result.title} />
            <DebugRow
              label="Fetch Source"
              value={forageStatus.phase === 'complete' ? forageStatus.source : 'N/A'}
            />
            <DebugRow label="HTML Length" value={`${result.html.length.toLocaleString()} chars`} />
            <DebugRow
              label="Markdown Length"
              value={`${result.markdown.length.toLocaleString()} chars`}
            />
          </div>
          {result.message && (
            <div className="p-2 bg-muted rounded text-xs">
              <span className="font-medium">Note:</span> {result.message}
            </div>
          )}
        </div>
      </details>
    </div>
  )
}

function DebugRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <div className="flex gap-2">
      <span className="text-muted-foreground shrink-0 w-32">{label}:</span>
      <span className="font-mono text-xs break-all">{value}</span>
    </div>
  )
}
