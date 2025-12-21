import { Card, CardContent } from '@/components/ui/card'
import DOMPurify from 'dompurify'

export function Content({
  title,
  view = 'html',
  html,
  markdown,
}: {
  title: string
  url?: string // Kept for interface compatibility but unused for now
  view?: 'markdown' | 'html'
  html?: string
  markdown?: string
}) {
  const content = view === 'html' ? html : markdown

  if (!content) {
    return (
      <Card className="w-full max-w-5xl mx-auto mt-4 overflow-visible">
        <CardContent className="p-8 text-center text-muted-foreground">
          No content available
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-5xl mx-auto shadow-sm border-border overflow-visible">
      {view === 'markdown' ? (
        <CardContent className="p-6 md:p-8">
          <pre
            aria-label={title}
            className="text-sm font-mono leading-relaxed whitespace-pre-wrap text-foreground/90 overflow-auto"
          >
            {content}
          </pre>
        </CardContent>
      ) : (
        <CardContent className="p-0">
          <article
            aria-label={title}
            className="prose prose-sm md:prose-base max-w-none bg-white text-black dark:bg-card dark:text-foreground break-words"
          >
            <div
              className="p-4 md:p-8"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }}
            />
          </article>
        </CardContent>
      )}
    </Card>
  )
}
