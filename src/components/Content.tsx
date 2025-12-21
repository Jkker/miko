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
      <Card className="w-full max-w-5xl mx-auto mt-4">
        <CardContent className="p-8 text-center text-muted-foreground">
          No content available
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-5xl mx-auto h-[calc(100vh-8rem)] flex flex-col overflow-hidden bg-background border-border shadow-sm">
      {view === 'markdown' ? (
        <CardContent className="bg-muted/30 p-0 flex-1 min-h-0 relative">
          <div className="absolute inset-0 overflow-auto p-6 md:p-10">
            <pre className="text-sm font-mono leading-relaxed whitespace-pre-wrap text-foreground/90">
              {content}
            </pre>
          </div>
        </CardContent>
      ) : (
        <div className="flex-1 min-h-0 w-full bg-white relative">
          <iframe
            title={title}
            srcDoc={DOMPurify.sanitize(content)}
            className="absolute inset-0 w-full h-full"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      )}
    </Card>
  )
}
