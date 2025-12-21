import { defineConfig } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import BabelPluginReactCompiler from 'babel-plugin-react-compiler'

export default defineConfig({
  plugins: [
    devtools(),
    tailwindcss(),
    TanStackRouterVite({
      generatedRouteTree: './src/routeTree.gen.ts',
      routesDirectory: './src/routes',
    }),
    viteReact({ babel: { plugins: [BabelPluginReactCompiler] } }),
  ],
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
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
