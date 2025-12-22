import { createFileRoute } from '@tanstack/react-router'
import { useLiveQuery, eq } from '@tanstack/react-db'
import { collection } from '#/lib/db'
import { type } from 'arktype'
import { ItemView } from '#/components/ItemView'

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
    <ItemView
      id={item.id}
      title={item.title}
      url={item.url}
      html={item.html}
      markdown={item.markdown}
      createdAt={item.createdAt}
      tags={item.tags ?? []}
      view={view}
      source={item.source}
      summary={item.summary}
    />
  )
}
