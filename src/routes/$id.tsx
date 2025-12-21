import { createFileRoute } from '@tanstack/react-router'
import { useLiveQuery, eq } from '@tanstack/react-db'
import { collection } from '@/lib/db'
import { Content } from '@/components/Content'
import { type } from 'arktype'
import { ContentHeader } from '@/components/ContentHeader'

export const Route = createFileRoute('/$id')({
  component: ItemRoute,
  validateSearch: type({ 'view?': "'markdown' | 'html'" }),
})

function ItemRoute() {
  const { id } = Route.useParams()
  const { view = 'html' } = Route.useSearch()
  const { data: item, isLoading } = useLiveQuery((q) =>
    q
      .from({ i: collection })
      .where(({ i }) => eq(i.id, id))
      .findOne(),
  )

  if (isLoading) return <div className="p-8 text-center text-gray-500">Loading...</div>
  if (!item) return <div className="p-8 text-center text-gray-500">Item not found</div>

  return (
    <div className="min-h-screen bg-background pb-20">
      <ContentHeader {...item} view={view} />
      <main className="p-4 md:p-8">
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
