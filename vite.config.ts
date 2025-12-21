import { defineConfig } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  plugins: [
    devtools(),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart(),
    viteReact({ babel: { plugins: [BabelPluginReactCompiler] } }),
  ],
  optimizeDeps: {
    include: ['react/jsx-runtime', 'react', 'react-dom'],
  },
})
