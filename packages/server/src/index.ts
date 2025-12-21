import { serve } from '@hono/node-server'
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { forage, getDefaultConfig } from './lib/forage.js'
import { closeBrowser } from './providers/index.js'
import type { HealthCheckResponse, ServerConfig } from './types.js'

const app = new Hono()

// Server state
let config: ServerConfig = getDefaultConfig()
const startTime = Date.now()

// Middleware
app.use('*', logger())
app.use(
  '*',
  cors({
    origin: config.corsOrigins,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
)

// Health check endpoint
app.get('/health', (c: Context) => {
  const response: HealthCheckResponse = {
    status: 'ok',
    version: '0.1.0',
    providers: config.providers.map((p) => ({
      name: p.name,
      type: p.type,
      status: p.enabled ? 'available' : 'unavailable',
    })),
    uptime: Date.now() - startTime,
  }
  return c.json(response)
})

// Get current config
app.get('/api/config', (c: Context) => {
  return c.json({
    providers: config.providers,
    corsProxies: config.corsProxies,
    raceTimeout: config.raceTimeout,
    maxConcurrent: config.maxConcurrent,
    browserlessConfigured: !!config.browserless,
    firecrawlConfigured: !!config.firecrawl,
  })
})

// Update config
app.put('/api/config', async (c: Context) => {
  try {
    const body = await c.req.json()

    // Merge with existing config (only update provided fields)
    if (body.providers) {
      config.providers = body.providers
    }
    if (body.corsProxies) {
      config.corsProxies = body.corsProxies
    }
    if (body.raceTimeout) {
      config.raceTimeout = body.raceTimeout
    }
    if (body.maxConcurrent) {
      config.maxConcurrent = body.maxConcurrent
    }
    if (body.browserless !== undefined) {
      config.browserless = body.browserless
    }
    if (body.firecrawl !== undefined) {
      config.firecrawl = body.firecrawl
    }

    return c.json({ success: true, config })
  } catch {
    return c.json({ success: false, error: 'Invalid configuration' }, 400)
  }
})

// Main forage endpoint
app.post('/api/forage', async (c: Context) => {
  try {
    const body = await c.req.json()
    const url = typeof body?.url === 'string' ? body.url : undefined

    if (!url) {
      return c.json({ status: 'error', error: 'URL is required' }, 400)
    }

    // Validate URL
    try {
      const _validated = new URL(url)
      void _validated
    } catch {
      return c.json({ status: 'error', error: 'Invalid URL' }, 400)
    }

    const result = await forage({ url, config })
    return c.json(result)
  } catch (error) {
    return c.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500,
    )
  }
})

// Test provider endpoint
app.post('/api/test-provider', async (c: Context) => {
  try {
    const body = await c.req.json()
    const { providerType, url } = body

    if (!url || !providerType) {
      return c.json({ status: 'error', error: 'URL and providerType are required' }, 400)
    }

    // Create config with only the requested provider
    const testConfig: ServerConfig = {
      ...config,
      providers: [
        {
          type: providerType,
          name: providerType,
          enabled: true,
          priority: 1,
        },
      ],
    }

    const result = await forage({ url, config: testConfig })
    return c.json(result)
  } catch (error) {
    return c.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500,
    )
  }
})

// Graceful shutdown
const shutdown = async () => {
  console.log('Shutting down...')
  await closeBrowser()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

// Start server
const port = config.port
console.log(`Starting miko server on port ${port}...`)

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info: { port: number }) => {
    console.log(`Server running at http://localhost:${info.port}`)
  },
)

export default app
