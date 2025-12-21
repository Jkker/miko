import { build } from 'vite'
import { injectManifest } from 'workbox-build'
import { rm } from 'fs/promises'
import { resolve } from 'path'

async function main() {
  console.log('Building Service Worker...')

  // 1. Bundle sw.ts using Vite
  await build({
    build: {
      emptyOutDir: false,
      lib: {
        entry: resolve('src/sw.ts'),
        formats: ['iife'],
        name: 'sw',
        fileName: () => 'sw-temp.js',
      },
      outDir: 'dist',
      minify: true,
    },
    configFile: false,
  })

  // 2. Inject Manifest
  const { count, size } = await injectManifest({
    swSrc: 'dist/sw-temp.js',
    swDest: 'dist/client/sw.js',
    globDirectory: 'dist/client',
    globPatterns: ['**/*.{js,css,html,ico,png,webp,woff2}'],
    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
  })

  console.log(`Generated sw.js, which will precache ${count} files, totaling ${size} bytes.`)

  // 3. Cleanup
  await rm('dist/sw-temp.js')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
