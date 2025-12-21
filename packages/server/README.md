# @miko/server

**Optional** self-hosted Hono Node.js server for miko web scraping.

> **Note**: This is an optional alternative to the default Cloudflare Workers deployment. Use this if you need to avoid Cloudflare rate limits or want full control over the backend.

## Features

- **Multiple fetch providers**: Direct fetch, CORS proxies, Patchright (anti-detection Playwright), Browserless, Firecrawl
- **Concurrent racing**: All enabled providers race concurrently, first success wins
- **Load balancing**: Automatic failover and provider health tracking
- **Anti-detection**: Uses [Patchright](https://github.com/Kaliiiiiiiiii-Vinyzu/patchright) for stealth browser automation
- **One-line deployment**: Docker Compose for easy deployment

## Quick Start

### Docker (Recommended)

```bash
docker compose up -d
```

The server will be available at `http://localhost:3001`.

### Development

```bash
pnpm install
pnpm dev
```

## API Endpoints

### `GET /health`

Health check endpoint.

**Response:**

```json
{
  "status": "ok",
  "version": "0.1.0",
  "providers": [
    { "name": "Direct Fetch", "type": "direct", "status": "available" }
  ],
  "uptime": 12345
}
```

### `POST /api/forage`

Fetch and scrape content from a URL.

**Request:**

```json
{
  "url": "https://example.com/article"
}
```

**Response:**

```json
{
  "status": "success",
  "html": "<html>...</html>",
  "source": "direct",
  "duration": 150
}
```

### `GET /api/config`

Get current server configuration.

### `PUT /api/config`

Update server configuration (providers, proxies, etc.).

### `POST /api/test-provider`

Test a specific provider.

**Request:**

```json
{
  "providerType": "patchright",
  "url": "https://example.com"
}
```

## Configuration

### Environment Variables

| Variable               | Default | Description              |
| ---------------------- | ------- | ------------------------ |
| `PORT`                 | `3001`  | Server port              |
| `BROWSERLESS_ENDPOINT` | -       | Browserless.io endpoint  |
| `BROWSERLESS_TOKEN`    | -       | Browserless.io API token |
| `FIRECRAWL_ENDPOINT`   | -       | Firecrawl API endpoint   |
| `FIRECRAWL_API_KEY`    | -       | Firecrawl API key        |

### Providers

1. **Direct Fetch** - Simple HTTP request (fastest, limited by CORS/bot protection)
2. **CORS Proxy** - Routes through CORS proxy services
3. **Patchright** - Headless browser with anti-detection patches
4. **Browserless** - Cloud browser rendering service
5. **Firecrawl** - AI-powered web scraping API

## CORS Proxies

Built-in support for:

- `corsproxy.io`
- `allorigins.win`
- `cors.sh`

Add custom proxies via the `/api/config` endpoint.

## Self-Hosting Browserless

```bash
docker run -p 3000:3000 browserless/chrome
```

Then configure:

```json
{
  "browserless": {
    "endpoint": "http://localhost:3000"
  }
}
```

## License

MIT
