import { useNavigate } from '@tanstack/react-router'
import { useLiveQuery } from '@tanstack/react-db'
import { commands, allTagsQuery } from '#/lib/db'
import { Content } from '#/components/Content'
import { ContentHeader } from '#/components/ContentHeader'
import { Button } from '#/components/ui/button'
import { collectAvailableTags } from '#/lib/tags'
import { toast } from 'sonner'
import { useState } from 'react'
import { Trash2, X } from 'lucide-react'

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
}

export function ItemView({
  id,
  title,
  url,
  html,
  markdown,
  createdAt,
  tags: initialTags,
  view,
  isIngesting = false,
  onDelete: customOnDelete,
}: ItemViewProps) {
  const navigate = useNavigate()
  const [isDeleting, setIsDeleting] = useState(false)

  const { data: tagsData } = useLiveQuery(allTagsQuery)
  const availableTags = collectAvailableTags(tagsData)

  const handleDelete = async () => {
    if (!isIngesting && !confirm('Are you sure you want to delete this article?')) return

    setIsDeleting(true)
    try {
      await commands.deleteItem(id)
      if (customOnDelete) {
        customOnDelete()
      } else {
        toast.success(isIngesting ? 'Content deleted' : 'Article deleted')
        void navigate({ to: '/' })
      }
    } catch {
      toast.error('Failed to delete content')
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

  return (
    <div className="min-h-screen bg-background pb-20 flex flex-col">
      <ContentHeader
        title={title}
        url={url}
        view={view}
        tags={initialTags}
        onTagsChange={handleTagsChange}
        availableTags={availableTags}
        createdAt={createdAt}
        actions={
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
        }
      />
      <main className="flex-1 p-4 md:p-8 space-y-4 overflow-x-hidden">
        <Content title={title} url={url} html={html} markdown={markdown} view={view} />
      </main>
    </div>
  )
}
