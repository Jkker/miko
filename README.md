# miko

A modern web content saver built with TanStack Start on Cloudflare Workers.

## Features

- **Cloudflare-First**: Deploys to Cloudflare Workers with Browser Rendering for web scraping
- **Client-Side Provider Management**: Configure and manage multiple scraping providers from the UI
- **Multi-Provider Racing**: All enabled providers race concurrently - first success wins
- **Offline First**: RxDB for local storage with full offline support
- **PWA Ready**: Installable progressive web app

## Provider Architecture

The client manages and load-balances between multiple content providers:

| Provider               | Description                           | Rate Limits        |
| ---------------------- | ------------------------------------- | ------------------ |
| **Cloudflare Browser** | Default, deployed with frontend       | Cloudflare limits  |
| **Direct Fetch**       | Client-side fetch (CORS dependent)    | None               |
| **CORS Proxies**       | corsproxy.io, allorigins.win, cors.sh | Service limits     |
| **Patchright Server**  | Self-hosted anti-detection browser    | None (self-hosted) |
| **Browserless.io**     | Cloud browser API                     | API limits         |
| **Firecrawl**          | AI-powered scraping API               | API limits         |

### How It Works

1. When fetching content, the client races all enabled providers concurrently
2. The first successful response wins
3. Failed providers are tracked with stats and can be auto-disabled on rate limits
4. Configure providers in Settings → Provider Settings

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

## Self-Hosted Patchright Server

For full control over web scraping without rate limits, deploy your own Patchright server:

```bash
cd packages/server
docker compose up -d
```

Then add it as a provider in Settings with endpoint: `http://your-server:3001`

See [packages/server/README.md](./packages/server/README.md) for full documentation.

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

### GitHub Copilot Setup

This repository is configured with custom instructions for GitHub Copilot coding agent:

- Custom instructions: `.github/copilot-instructions.md`
- Setup workflow: `.github/workflows/copilot-setup-steps.yml`

See [Best practices for Copilot coding agent](https://gh.io/copilot-coding-agent-tips) for more information.

### Commands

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
