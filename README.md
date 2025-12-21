# miko

A modern web content saver built with TanStack Start on Cloudflare Workers.

## Features

- **Cloudflare-First**: Deploys to Cloudflare Workers with Browser Rendering for web scraping
- **Multi-Provider Scraping**: Direct fetch, Cloudflare Browser Rendering, and fallback providers
- **Offline First**: RxDB for local storage with full offline support
- **PWA Ready**: Installable progressive web app

## Quick Start

### Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Or with Wrangler (Cloudflare local development)
pnpm wrangler:dev
```

### Production (Cloudflare)

```bash
pnpm deploy
```

## Self-Hosted Backend (Optional)

For cases where you need a self-hosted backend (e.g., to avoid Cloudflare rate limits), a containerized Hono server is available:

```bash
cd packages/server
docker compose up -d
```

See [packages/server/README.md](./packages/server/README.md) for details on the self-hosted server.

## Tech Stack

| Component | Technology                                                |
| --------- | --------------------------------------------------------- |
| Framework | TanStack Start, React 19, TanStack Router, TanStack Query |
| Hosting   | Cloudflare Workers + Browser Rendering                    |
| Styling   | Tailwind CSS 4                                            |
| Storage   | RxDB (IndexedDB)                                          |
| Build     | Vite 8, TypeScript 5                                      |
| Testing   | Vitest, Playwright                                        |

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
