import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { collection } from '@/lib/db'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<'date-desc' | 'date-asc' | 'title'>('date-desc')
  const { data: items } = useLiveQuery((q) =>
    q.from({ i: collection }).orderBy(({ i }) => i.createdAt, 'desc'),
  )

  const filteredItems = items.filter((i) => i.title?.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <header className="mb-6 flex justify-between items-center max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900">Memo</h1>
        <Link
          to="/ingest"
          search={{ url: 'https://example.com' }}
          className="text-xs text-blue-500 hover:underline"
        >
          Simulate Share
        </Link>
      </header>

      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex gap-4">
          <input
            className="flex-1 p-2 border rounded shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder="Search saved items..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <select
            className="p-2 border rounded shadow-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
          >
            <option value="date-desc">Newest</option>
            <option value="date-asc">Oldest</option>
            <option value="title">Title</option>
          </select>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <Link
              key={item.id}
              to="/$id"
              params={{ id: item.id }}
              className="block p-5 bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-blue-100 transition-all"
            >
              <h2 className="text-lg font-bold mb-2 text-gray-800 line-clamp-2">{item.title}</h2>
              <p className="text-gray-500 text-sm mb-4 line-clamp-3">{item.excerpt}</p>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400">
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
                <span
                  className={cn(
                    'px-2 py-1 rounded-full font-medium',
                    item.status === 'saved'
                      ? 'bg-green-100 text-green-700'
                      : item.status === 'failed'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-yellow-100 text-yellow-700',
                  )}
                >
                  {item.status}
                </span>
              </div>
            </Link>
          ))}
          {filteredItems.length === 0 && (
            <div className="col-span-full text-center text-gray-500 py-20 bg-white rounded-xl border border-dashed">
              <p>No items found.</p>
              <p className="text-sm mt-2">Share a URL with this app to save it.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
