import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { type } from 'arktype'
import { ingest } from '@/lib/ingest'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Content } from '@/components/Content'
import { commands, queries } from '@/lib/db'
import { useState, useEffect } from 'react'
import { ContentHeader } from '@/components/ContentHeader'
import { TagSelect } from '@/components/ui/tag-select'
import { type ForageStatus } from '@/lib/forage'
import { cn } from '@/lib/utils'
import { Loader2, Check, X, Globe, Server, FileText } from 'lucide-react'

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
  // Accepts: URL (validated), plain text, or empty URL (for manual input)
  validateSearch: type
    .or({ url: 'string.url' }, { text: 'string' })
    .and({ title: 'string?', view: "'markdown' | 'html'?" }),
})

function IngestRoute() {
  const search = Route.useSearch()
  const { view, ...ingestParams } = search
  const [isDeleted, setIsDeleted] = useState(false)
  const [forageStatus, setForageStatus] = useState<ForageStatus>({ phase: 'idle' })
  const [tags, setTags] = useState<string[]>([])
  const [availableTags, setAvailableTags] = useState<string[]>([])
  const [showTagEditor, setShowTagEditor] = useState(false)

  // Fetch available tags
  useEffect(() => {
    void queries.getAllTags().then(setAvailableTags)
  }, [])

  const { isLoading, isError, error, refetch, data } = useQuery({
    queryKey: ['ingest', ingestParams],
    queryFn: async () => ingest(ingestParams, setForageStatus),
    retry: 1,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    enabled: !isDeleted && ('url' in ingestParams || 'text' in ingestParams),
  })

  // Auto-show tag editor on success
  useEffect(() => {
    if (data && !isDeleted) {
      setShowTagEditor(true)
    }
  }, [data, isDeleted])

  const handleTagsChange = async (newTags: string[]) => {
    setTags(newTags)
    if (data?.id) {
      await commands.updateItemTags(data.id, newTags)
    }
  }

  const handleCancel = async () => {
    if (data?.id) {
      try {
        await commands.deleteItem(data.id)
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
      return (
        <div className="space-y-4">
          {/* Tag Editor */}
          {showTagEditor && (
            <div className="max-w-4xl mx-auto">
              <div className="p-4 bg-card rounded-lg border">
                <label className="text-sm font-medium mb-2 block">Tags</label>
                <TagSelect
                  value={tags}
                  onChange={handleTagsChange}
                  availableTags={availableTags}
                  autoFocus
                  placeholder="Add tags to organize this content..."
                />
              </div>
            </div>
          )}

          <Content {...data} view={view} />
        </div>
      )
    }

    // No valid params
    return (
      <div className="p-6 max-w-md mx-auto text-center pt-12">
        <h2 className="text-xl font-bold text-foreground mb-2">Share Content</h2>
        <p className="text-muted-foreground mb-4">
          Share a URL or text with this app to save it for later.
        </p>
        <GoHomeButton variant="default" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <ContentHeader
        title={data?.title}
        url={data?.url}
        view={view ?? 'html'}
        actions={
          data && !isDeleted ? (
            <Button variant="destructive" size="sm" onClick={handleCancel}>
              Cancel
            </Button>
          ) : null
        }
      />
      <main className="p-4 md:p-8">{renderContent()}</main>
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
