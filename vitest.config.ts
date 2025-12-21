import { defineConfig } from 'vitest/config'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'

export default defineConfig({
  plugins: [tailwindcss(), viteReact({ babel: { plugins: [BabelPluginReactCompiler] } })],
  test: {
    include: ['./src/**/*.test.{ts,tsx}', './src/**/*.spec.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**'],
    environment: 'node',
  },
})
