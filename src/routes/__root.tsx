import { Toaster } from '#/components/ui/sonner'
import { ThemeProvider } from '#/components/theme-provider'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { HeadContent, Scripts, createRootRoute, Link } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { Button } from '#/components/ui/button'
import { Link2 } from 'lucide-react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import css from '../styles.css?url'
import swUrl from '../sw.ts?worker&url'

const queryClient = new QueryClient()

export const Route = createRootRoute({
  ssr: false,
  notFoundComponent: () => (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="text-center space-y-4 max-w-md">
        <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/10 mb-4">
          <Link2 className="size-8 text-primary" />
        </div>
        <h1 className="text-2xl font-bold">Page Not Found</h1>
        <p className="text-muted-foreground">
          The page you're looking for doesn't exist. Would you like to add some content instead?
        </p>
        <div className="flex gap-2 justify-center">
          <Button variant="outline" asChild>
            <Link to="/">Go Home</Link>
          </Button>
          <Button asChild>
            <Link to="/ingest">Add Content</Link>
          </Button>
        </div>
      </div>
    </div>
  ),
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        name: 'theme-color',
        content: '#ffffff',
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: '#0b0b0f',
        media: '(prefers-color-scheme: dark)',
      },
      {
        name: 'theme-color',
        content: '#0b0b0f',
      },
      {
        title: 'miko',
      },
      {
        name: 'description',
        content: 'I save whatever you share with me.',
      },
      {
        name: 'apple-mobile-web-app-capable',
        content: 'yes',
      },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'default',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: css,
      },
      {
        rel: 'manifest',
        href: '/manifest.webmanifest',
      },
      {
        rel: 'apple-touch-icon',
        href: '/favicon.png',
      },
    ],
  }),

  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const stored = localStorage.getItem('miko-theme');
                const system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                const theme = stored || system;
                const root = document.documentElement;
                root.classList.toggle('dark', theme === 'dark');
                root.style.colorScheme = theme;
                const themeColor = theme === 'dark' ? '#0b0b0f' : '#ffffff';
                const metaTheme = document.querySelector('meta[name="theme-color"]:not([media])');
                if (metaTheme) {
                  metaTheme.setAttribute('content', themeColor);
                }
              })();
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('${swUrl}', { type: 'module' });
                });
              }
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
          <Scripts />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
