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
      <div className="w-full max-w-5xl mx-auto mt-4 text-center text-muted-foreground">
        No content available
      </div>
    )
  }

  return (
    <section className="w-full max-w-5xl mx-auto px-4 sm:px-0">
      {view === 'markdown' ? (
        <div className="rounded-xl border border-border/60 bg-muted/30 p-4 md:p-6 overflow-hidden">
          <pre
            aria-label={title}
            className="text-sm font-mono leading-relaxed whitespace-pre-wrap text-foreground/90 break-words"
          >
            {content}
          </pre>
        </div>
      ) : (
        <article
          aria-label={title}
          className="rounded-xl border border-border/60 bg-card/70 p-4 md:p-6 overflow-hidden shadow-sm"
        >
          <div
            className="
              prose dark:prose-invert prose-sm sm:prose-base max-w-none
              prose-a:text-primary prose-a:no-underline hover:prose-a:underline
              prose-a:break-words prose-pre:whitespace-pre-wrap prose-pre:break-words
              prose-img:rounded-lg prose-img:mx-auto prose-code:break-words
              break-words overflow-hidden
            "
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }}
          />
        </article>
      )}
    </section>
  )
}
