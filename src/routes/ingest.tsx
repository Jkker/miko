import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { type } from 'arktype'
import { ingest } from '@/lib/ingest'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Content } from '@/components/Content'
import { commands } from '@/lib/db'
import { useState } from 'react'
import { ContentHeader } from '@/components/ContentHeader'

export const Route = createFileRoute('/ingest')({
  component: IngestRoute,
  validateSearch: type
    .or({ url: 'string.url' }, { text: 'string' }, { files: 'unknown[]' })
    .and({ title: 'string?', view: "'markdown' | 'html'?" }),
})

function IngestRoute() {
  const search = Route.useSearch()
  // Separation of concerns: view is UI state, rest is data source
  const { view, ...ingestParams } = search
  const [isDeleted, setIsDeleted] = useState(false)

  const { isLoading, isError, error, refetch, data } = useQuery({
    // Exclude view from query key to prevent refetching on toggle
    queryKey: ['ingest', ingestParams],
    queryFn: async () => ingest(ingestParams),
    retry: 1, // Retry once
    staleTime: Infinity, // Don't auto-refetch
    gcTime: 0, // Don't cache deeply, we want to run this when we visit
    refetchOnWindowFocus: false,
    enabled: !isDeleted,
  })

  // ... (handleCancel remains the same)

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

  const renderContent = () => {
    if (isDeleted) {
      return (
        <div className="p-6 max-w-md mx-auto text-center">
          <h2 className="text-xl font-bold text-gray-700 mb-4">Content Deleted</h2>
          <Button onClick={() => window.location.reload()}>Start Over</Button>
        </div>
      )
    }

    if (isLoading) {
      return (
        <div className="max-w-4xl mx-auto space-y-6 pt-8">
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
        <div className="p-6 max-w-md mx-auto text-center pt-12">
          <h2 className="text-xl font-bold text-red-600 mb-2">Ingestion Failed</h2>
          <p className="text-gray-700 mb-4">{error?.message || 'Unknown error'}</p>
          <Button onClick={() => refetch()}>Retry</Button>
        </div>
      )
    }

    if (data) {
      return <Content {...data} view={view} />
    }

    return <div className="p-6 text-center pt-12">Initializing...</div>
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
