import { defineConfig } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'
import { playwright } from '@vitest/browser-playwright'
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
      manifest: {
        name: 'miko',
        short_name: 'miko',
        description: 'Read it later, everywhere.',
        theme_color: '#ED9E77',
        icons: [{ src: 'public/favicon.webp' }],
        start_url: '/',
        display: 'standalone',
        share_target: {
          action: '/ingest',
          method: 'GET',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'files', accept: ['*/*'] }],
          },
        },
      },
    }),
  ],
  test: {
    include: ['./**/*.test.{ts,tsx}', './**/*.spec.{ts,tsx}'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
  optimizeDeps: {
    include: ['react/jsx-runtime', 'react', 'react-dom'],
  },
})

export default config
