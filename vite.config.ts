import { defineConfig } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  plugins: [
    process.env.VITEST ? undefined : cloudflare({ viteEnvironment: { name: 'ssr' } }),
    devtools(),
    viteTsConfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    tanstackStart(),
    viteReact({ babel: { plugins: [BabelPluginReactCompiler] } }),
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
