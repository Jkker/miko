import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useLiveQuery, eq } from '@tanstack/react-db'
import { collection, commands, allTagsQuery } from '@/lib/db'
import { Content } from '@/components/Content'
import { type } from 'arktype'
import { ContentHeader } from '@/components/ContentHeader'
import { Button } from '@/components/ui/button'
import { TagSelect } from '@/components/ui/tag-select'
import { collectAvailableTags } from '@/lib/tags'
import { toast } from 'sonner'
import { useState } from 'react'
import { Trash2 } from 'lucide-react'

export const Route = createFileRoute('/$id')({
  component: ItemRoute,
  validateSearch: type({ 'view?': "'markdown' | 'html'" }),
})

function ItemRoute() {
  const { id } = Route.useParams()
  const { view = 'html' } = Route.useSearch()
  const navigate = useNavigate()
  const [isDeleting, setIsDeleting] = useState(false)

  const { data: item, isLoading } = useLiveQuery((q) =>
    q
      .from({ i: collection })
      .where(({ i }) => eq(i.id, id))
      .findOne(),
  )

  const { data: tagsData } = useLiveQuery(allTagsQuery)
  const availableTags = collectAvailableTags(tagsData)

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this article?')) return

    setIsDeleting(true)
    try {
      await commands.deleteItem(id)
      toast.success('Article deleted')
      void navigate({ to: '/' })
    } catch {
      toast.error('Failed to delete article')
      setIsDeleting(false)
    }
  }

  const handleTagsChange = async (newTags: string[]) => {
    try {
      await commands.updateItemTags(id, newTags)
    } catch {
      toast.error('Failed to update tags')
    }
  }

  if (isLoading) return <div className="p-8 text-center text-gray-500">Loading...</div>
  if (!item) return <div className="p-8 text-center text-gray-500">Item not found</div>

  return (
    <div className="min-h-screen bg-background pb-20 flex flex-col">
      <ContentHeader
        {...item}
        view={view}
        actions={
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={isDeleting}
            title="Delete article"
          >
            <Trash2 className="size-4" />
            <span className="ml-1 hidden sm:inline">
              {isDeleting ? 'Deleting...' : 'Delete'}
            </span>
          </Button>
        }
      />
      <main className="flex-1 p-4 md:p-8 space-y-4">
        <div className="max-w-4xl mx-auto space-y-2">
          <label className="text-sm font-medium">Tags</label>
          <TagSelect
            value={item.tags ?? []}
            onChange={handleTagsChange}
            availableTags={availableTags}
            placeholder="Add tags to organize this article..."
          />
        </div>
        <Content
          title={item.title}
          url={item.url}
          html={item.html}
          markdown={item.markdown}
          view={view}
        />
      </main>
    </div>
  )
}
