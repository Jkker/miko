import { Toaster } from '#/components/ui/sonner'
import { ThemeProvider } from '#/components/theme-provider'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import css from '../styles.css?url'
import swUrl from '../sw.ts?worker&url'

const queryClient = new QueryClient()

export const Route = createRootRoute({
  ssr: false,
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
