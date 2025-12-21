# miko

A modern web content saver with separate frontend and backend architecture.

## Architecture

```
miko/
├── packages/
│   ├── client/     # React 19 SPA (static, deployable to any CDN)
│   └── server/     # Hono Node.js API (containerized)
└── e2e/            # End-to-end tests
```

## Features

- **Static Frontend**: Pure React SPA deployable to any static host (Vercel, Netlify, Cloudflare Pages, etc.)
- **Containerized Backend**: Hono Node.js server with Docker support
- **Multi-Provider Scraping**: Direct fetch, CORS proxies, Patchright (anti-detection browser), Browserless, Firecrawl
- **Concurrent Racing**: All fetch methods race simultaneously for fastest result
- **Multi-Server Support**: Configure multiple backend servers for load balancing
- **Offline First**: RxDB for local storage with full offline support
- **PWA Ready**: Installable progressive web app

## Quick Start

### Development

```bash
# Install dependencies
pnpm install

# Start both client and server
pnpm dev

# Or start individually
pnpm dev:client  # http://localhost:3000
pnpm dev:server  # http://localhost:3001
```

### Production

**Client (Static)**

```bash
pnpm build:client
# Deploy dist/ to any static host
```

**Server (Docker)**

```bash
cd packages/server
docker compose up -d
```

## Configuration

### Server Settings

Navigate to `/settings` in the app to:

- Add/remove backend servers
- Test server connectivity
- Enable/disable servers
- Set active server for requests

### Multiple Backends

The client supports multiple backend servers. When fetching content:

1. Local fetch is attempted (for CORS-enabled sites)
2. All enabled servers are tried concurrently
3. First successful response wins

## Tech Stack

| Component | Technology                                         |
| --------- | -------------------------------------------------- |
| Frontend  | React 19, TanStack Router, TanStack Query, Zustand |
| Backend   | Hono, Node.js, Patchright                          |
| Styling   | Tailwind CSS 4                                     |
| Storage   | RxDB (IndexedDB)                                   |
| Build     | Vite 8, TypeScript 5                               |
| Testing   | Vitest, Playwright                                 |

## API Endpoints

See [packages/server/README.md](./packages/server/README.md) for full API documentation.

### Key Endpoints

- `GET /health` - Health check
- `POST /api/forage` - Fetch and scrape a URL
- `GET /api/config` - Get server configuration
- `PUT /api/config` - Update configuration

## Development

```bash
# Run tests
pnpm test

# Run E2E tests
pnpm test:e2e

# Type check
pnpm typecheck

# Lint
pnpm lint
```

## License

MIT
