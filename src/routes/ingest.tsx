import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { type } from 'arktype'
import { ingest } from '#/lib/ingest'
import type { IngestResult } from '#/lib/types'
import { RateLimitError, type ForageStatus } from '#/lib/forage'
import { Skeleton } from '#/components/ui/skeleton'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { toast } from 'sonner'
import { ItemView } from '#/components/ItemView'
import { useState, useEffect, useRef } from 'react'
import { cn } from '#/lib/utils'
import { normalizeURL } from '#/utils/url'
import {
  Loader2,
  Check,
  X,
  Globe,
  Server,
  FileText,
  Link2,
  ChevronDown,
  Bug,
  Zap,
  Cloud,
} from 'lucide-react'

function getProviderIcon(providerId: string) {
  if (providerId.includes('cloudflare')) return <Cloud className="size-4" />
  if (providerId.includes('patchright')) return <Server className="size-4" />
  if (providerId.includes('firecrawl')) return <Zap className="size-4" />
  if (providerId.includes('direct')) return <Globe className="size-4" />
  return <Link2 className="size-4" />
}

function getErrorMessage(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const maybe = err as { message?: unknown }
    return typeof maybe.message === 'string' ? maybe.message : undefined
  }
  return undefined
}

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
  const normalizedUrl = normalizeURL(rawUrl || text || '')
  const hasValidInput = normalizedUrl || text

  const [isDeleted, setIsDeleted] = useState(false)
  const [forageStatus, setForageStatus] = useState<ForageStatus>({ phase: 'idle' })
  const [inputURL, setInputURL] = useState('')
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null)
  const urlInputRef = useRef<HTMLInputElement>(null)

  // Build params with normalized URL
  const ingestParams = {
    ...(normalizedUrl ? { url: normalizedUrl } : {}),
    ...(text ? { text } : {}),
    ...(title ? { title } : {}),
  }

  // Check clipboard for URL on mount if no input provided
  useEffect(() => {
    const checkClipboard = async () => {
      try {
        // Only check if clipboard API is available and we have permission
        if (!navigator.clipboard?.readText) return

        const clipText = await navigator.clipboard.readText()
        const normalized = normalizeURL(clipText)

        if (normalized) {
          // Auto-navigate to ingest with the clipboard URL
          toast.info('URL found in clipboard', {
            description: 'Saving content from clipboard...',
            action: {
              label: 'Cancel',
              onClick: () => void navigate({ to: '/' }),
            },
          })
          setInputURL(clipText)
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
    const normalized = normalizeURL(inputURL)
    if (normalized) {
      void navigate({ to: '/ingest', search: { url: normalized } })
    } else {
      toast.error('Invalid URL', { description: 'Please enter a valid URL' })
    }
  }

  const shouldFetchContent = !isDeleted && Boolean(hasValidInput)

  const { isLoading, isError, error, refetch, data, failureCount, isFetching } = useQuery({
    queryKey: ['ingest', ingestParams],
    queryFn: async () => ingest(ingestParams, setForageStatus),
    retry: 5,
    retryDelay: (attempt: number, error: unknown) => {
      const delay = error instanceof RateLimitError ? error.retryAfter : 2000 * Math.pow(2, attempt)
      setRetryCountdown(Math.ceil(delay / 1000))
      return delay
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    enabled: shouldFetchContent,
  })

  // Auto-redirect to item page after successful ingestion
  useEffect(() => {
    if (data && !isDeleted) {
      // Short delay to show completion state before redirect
      const REDIRECT_DELAY_MS = 1500
      const timer = setTimeout(() => {
        void navigate({ to: '/$id', params: { id: data.id } })
      }, REDIRECT_DELAY_MS)
      return () => clearTimeout(timer)
    }
  }, [data, isDeleted, navigate])

  // Handle retry countdown
  useEffect(() => {
    if (retryCountdown === null) return
    if (retryCountdown <= 0) {
      setRetryCountdown(null)
      return
    }
    const timer = setInterval(() => setRetryCountdown((c) => (c ? c - 1 : null)), 1000)
    return () => clearInterval(timer)
  }, [retryCountdown])

  const renderProgress = () => {
    if (forageStatus.phase === 'idle') return null

    const isRetrying = failureCount > 0 && isFetching

    // Provider icon mapping moved to module scope: getProviderIcon

    return (
      <div className="mb-6 p-4 bg-card rounded-lg border max-w-4xl mx-auto shadow-sm">
        <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
          {forageStatus.phase === 'complete' ? (
            <Check className="size-4 text-green-500" />
          ) : forageStatus.phase === 'failed' ? (
            <X className="size-4 text-destructive" />
          ) : (
            <Loader2 className="size-4 animate-spin text-primary" />
          )}
          {forageStatus.phase === 'complete'
            ? 'Fetching Complete'
            : forageStatus.phase === 'parsing'
              ? 'Parsing Content'
              : isRetrying
                ? `Retrying (Attempt ${failureCount + 1})...`
                : 'Racing Providers'}
        </h3>
        <div className="space-y-3">
          {/* Provider Status Rows */}
          {forageStatus.phase === 'fetching' &&
            forageStatus.providers.map((p) => (
              <StatusRow
                key={p.providerId}
                label={p.providerName}
                icon={getProviderIcon(p.providerId)}
                status={p.status === 'rate-limited' ? 'failed' : p.status}
                duration={p.duration}
              />
            ))}

          {/* Show winning provider on complete */}
          {forageStatus.phase === 'complete' && (
            <StatusRow
              label={forageStatus.source}
              icon={getProviderIcon(forageStatus.providerId)}
              status="success"
            />
          )}

          {/* Parsing Status */}
          {(forageStatus.phase === 'parsing' || forageStatus.phase === 'complete') && (
            <StatusRow
              label="Parsing Content"
              icon={<FileText className="size-4" />}
              status={forageStatus.phase === 'parsing' ? 'pending' : 'success'}
            />
          )}
        </div>

        {retryCountdown !== null && isFetching && (
          <div className="mt-4 p-2.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/30 rounded text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <Loader2 className="size-3 animate-spin" />
            Rate limit reached. Retrying in {retryCountdown}s...
          </div>
        )}

        {forageStatus.phase === 'complete' && (
          <>
            <p className="text-xs text-muted-foreground mt-3 italic">
              Content fetched via{' '}
              {forageStatus.source === 'direct'
                ? 'direct server request'
                : 'Cloudflare Browser Rendering'}
            </p>
            {data && (
              <p className="text-xs text-primary mt-2 font-medium">
                ✓ Saved! Redirecting to article...
              </p>
            )}
          </>
        )}
      </div>
    )
  }

  const renderContent = () => {
    if (isDeleted) {
      return (
        <div className="p-6 max-w-md mx-auto text-center mt-12">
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
        <div className="max-w-4xl mx-auto space-y-6 pt-12 px-4">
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
        <div className="max-w-md mx-auto pt-24 px-4">
          {renderProgress()}
          <div className="p-6 text-center">
            <h2 className="text-xl font-bold text-destructive mb-2">Ingestion Failed</h2>
            <p className="text-muted-foreground mb-4">
              {getErrorMessage(error) || 'Unknown error'}
            </p>
            <div className="space-x-2">
              <GoHomeButton />
              <Button onClick={() => refetch()}>Retry</Button>
            </div>
          </div>
        </div>
      )
    }

    if (data) {
      const result = data
      return (
        <div className="space-y-4">
          <ItemView
            id={result.id}
            title={result.title}
            url={result.url}
            html={result.html}
            markdown={result.markdown}
            createdAt={Date.now()}
            tags={[]}
            view={view ?? 'html'}
            isIngesting
            onDelete={() => setIsDeleted(true)}
          />
          <div className="px-4 pb-8">
            {/* Debug Info Accordion */}
            <DebugAccordion
              rawUrl={rawUrl}
              normalizedUrl={normalizedUrl}
              text={text}
              title={title}
              result={result}
              forageStatus={forageStatus}
            />
          </div>
        </div>
      )
    }

    // No valid params - show manual input form
    return (
      <div className="p-6 max-w-md mx-auto pt-24">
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
              value={inputURL}
              onChange={(e) => setInputURL(e.target.value)}
              className="pl-10"
              autoFocus
            />
          </div>
          <div className="flex gap-2">
            <GoHomeButton />
            <Button type="submit" className="flex-1" disabled={!inputURL.trim()}>
              Save Content
            </Button>
          </div>
        </form>
      </div>
    )
  }

  return <div className="min-h-screen bg-background pb-20">{renderContent()}</div>
}

interface StatusRowProps {
  label: string
  icon: React.ReactNode
  status: 'pending' | 'success' | 'failed' | 'skipped' | 'retrying'
  duration?: number
}

function StatusRow({ label, icon, status, duration }: StatusRowProps) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground">{icon}</span>
      <span className="flex-1">{label}</span>
      {duration !== undefined && status === 'success' && (
        <span className="text-xs text-muted-foreground">{duration}ms</span>
      )}
      <span
        className={cn(
          'flex items-center gap-1.5 font-medium',
          status === 'pending' && 'text-muted-foreground',
          status === 'success' && 'text-green-600 dark:text-green-400',
          status === 'failed' && 'text-destructive',
          status === 'skipped' && 'text-muted-foreground/60',
          status === 'retrying' && 'text-amber-600 dark:text-amber-400',
        )}
      >
        {status === 'pending' && <Loader2 className="size-3.5 animate-spin" />}
        {status === 'retrying' && <Loader2 className="size-3.5 animate-spin" />}
        {status === 'success' && <Check className="size-3.5" />}
        {status === 'failed' && <X className="size-3.5" />}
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
        onToggle={(e: React.SyntheticEvent<HTMLDetailsElement>) => setIsOpen(e.currentTarget.open)}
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
