import { defineConfig } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'
import { VitePWA } from 'vite-plugin-pwa'
import { cloudflare } from '@cloudflare/vite-plugin'

const config = defineConfig({
  plugins: [
    process.env.VITEST ? undefined : cloudflare({ viteEnvironment: { name: 'ssr' } }),
    devtools(),
    viteTsConfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    tanstackStart(),
    viteReact({ babel: { plugins: [BabelPluginReactCompiler] } }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.png', 'favicon.webp'],
      manifest: {
        name: 'miko',
        short_name: 'miko',
        description: 'Read it later, everywhere.',
        theme_color: '#ED9E77',
        background_color: '#ffffff',
        icons: [
          { src: '/favicon.ico', sizes: '64x64 32x32 16x16', type: 'image/x-icon' },
          { src: '/favicon.png', sizes: '512x512', type: 'image/png' },
          { src: '/favicon.png', sizes: '192x192', type: 'image/png' },
          { src: '/favicon.webp', sizes: '512x512', type: 'image/webp', purpose: 'maskable' },
        ],
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        share_target: {
          action: '/ingest',
          method: 'GET',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
          },
        },
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,webp,woff2}'],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  test: {
    include: ['./src/**/*.test.{ts,tsx}', './src/**/*.spec.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**'],
    environment: 'node',
    globals: true,
  },
  optimizeDeps: {
    include: ['react/jsx-runtime', 'react', 'react-dom'],
  },
})

export default config
