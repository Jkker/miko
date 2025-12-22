# yt-dlp Provider Integration

This document explains how to set up and use the yt-dlp provider for video content ingestion.

## Overview

The yt-dlp provider enables Miko to extract metadata and subtitles from video platforms like:

- YouTube
- Bilibili
- Vimeo
- Twitter/X
- Reddit
- TikTok
- Twitch
- Dailymotion
- And 1000+ more (see [yt-dlp supported sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md))

## How It Works

1. **Rule-Based Routing**: When a URL is ingested, Miko automatically detects if it's from a video platform
2. **Provider Selection**: Video URLs are routed to the yt-dlp provider (if enabled)
3. **External Server**: The provider calls an external yt-dlp server API to extract content
4. **Subtitle Extraction**: Subtitles are extracted in both plaintext and timestamped formats

## Setting Up yt-dlp Server

### Option 1: Use Existing yt-dlp Server

If you already have a yt-dlp server running, configure it in Miko's settings:

1. Go to Settings
2. Add a new provider of type "yt-dlp Server"
3. Set the endpoint URL (e.g., `http://localhost:3002`)
4. Optionally add an API key if your server requires authentication

### Option 2: Create Your Own yt-dlp Server

Here's a minimal Node.js server implementation:

```javascript
// server.js
import express from 'express'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)
const app = express()
app.use(express.json())

app.post('/api/extract', async (req, res) => {
  const { url, extractSubtitles } = req.body

  try {
    // Extract video metadata
    const { stdout: infoJson } = await execAsync(
      `yt-dlp --dump-json --no-warnings "${url}"`
    )
    const info = JSON.parse(infoJson)

    // Build HTML description
    const html = `
      <h1>${info.title}</h1>
      <p>${info.description || ''}</p>
      <p><strong>Duration:</strong> ${info.duration}s</p>
      <p><strong>Uploader:</strong> ${info.uploader}</p>
    `

    let subtitles
    if (extractSubtitles) {
      // Extract subtitles
      const { stdout: subs } = await execAsync(
        `yt-dlp --write-auto-sub --skip-download --sub-format vtt --print "%(subtitles)s" "${url}" || echo "{}"`
      )

      // Extract plaintext version
      const { stdout: plaintext } = await execAsync(
        `yt-dlp --write-auto-sub --skip-download --convert-subs txt --print-to-file "%(subtitles)s" - "${url}" || echo ""`
      )

      subtitles = {
        plaintext: plaintext.trim(),
        timestamped: subs.trim()
      }
    }

    res.json({
      success: true,
      html,
      subtitles
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    })
  }
})

app.listen(3002, () => {
  console.log('yt-dlp server running on http://localhost:3002')
})
```

Install dependencies:

```bash
npm install express
```

Run the server:

```bash
node server.js
```

### Option 3: Use Docker

Create a `Dockerfile`:

```dockerfile
FROM node:20-alpine

# Install yt-dlp and ffmpeg
RUN apk add --no-cache python3 py3-pip ffmpeg
RUN pip3 install yt-dlp

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY server.js ./

EXPOSE 3002
CMD ["node", "server.js"]
```

Build and run:

```bash
docker build -t yt-dlp-server .
docker run -p 3002:3002 yt-dlp-server
```

## API Specification

### POST /api/extract

**Request:**

```json
{
  "url": "https://www.youtube.com/watch?v=...",
  "extractSubtitles": true
}
```

**Response (Success):**

```json
{
  "success": true,
  "html": "<h1>Video Title</h1><p>Description...</p>",
  "subtitles": {
    "plaintext": "Hello world\\nThis is a subtitle...",
    "timestamped": "WEBVTT\\n\\n00:00:00.000 --> 00:00:02.000\\nHello world..."
  }
}
```

**Response (Error):**

```json
{
  "success": false,
  "error": "Error message"
}
```

## Configuration

### Provider Settings

| Setting  | Description              | Default                 |
| -------- | ------------------------ | ----------------------- |
| Endpoint | Server URL               | `http://localhost:3002` |
| API Key  | Optional authentication  | None                    |
| Priority | Provider racing priority | 0 (highest)             |

### URL Routing Rules

Video URLs are automatically detected by pattern matching. Current patterns:

- YouTube: `youtube.com`, `youtu.be`
- Bilibili: `bilibili.com`
- Vimeo: `vimeo.com`
- Twitter/X: `twitter.com`, `x.com`
- Reddit: `reddit.com/.../comments/`
- TikTok: `tiktok.com/@.../video/`
- Twitch: `twitch.tv`
- Dailymotion: `dailymotion.com/video/`

## Viewing Subtitles

Once a video is ingested with subtitles, you can:

1. View the video metadata (title, description, etc.) in HTML or Markdown format
2. Toggle between different views in the item detail page
3. Access subtitles data from the database (stored in `subtitles` field)

## Limitations

- yt-dlp cannot run directly in Cloudflare Workers (requires external server)
- Subtitle extraction depends on availability on the video platform
- Some platforms may require cookies or authentication
- Rate limiting may apply based on video platform

## Troubleshooting

### Server Connection Failed

1. Check if yt-dlp server is running: `curl http://localhost:3002/health`
2. Verify endpoint URL in Miko settings
3. Check firewall settings

### No Subtitles Extracted

1. Check if video has subtitles on the platform
2. Try different subtitle languages: `--sub-lang en,auto`
3. Check yt-dlp server logs

### Video Extraction Failed

1. Update yt-dlp: `pip install --upgrade yt-dlp`
2. Check if video is geo-restricted
3. Try with cookies: `--cookies-from-browser chrome`

## Advanced Configuration

### Custom yt-dlp Options

Modify the server to pass custom options:

```javascript
const command = `yt-dlp ${customOptions} --dump-json "${url}"`
```

Common options:

- `--cookies-from-browser chrome` - Use browser cookies
- `--geo-bypass` - Bypass geographic restrictions
- `--format best` - Select video quality
- `--sub-lang en,auto` - Subtitle languages

### Caching

Implement caching to avoid redundant extractions:

```javascript
const cache = new Map()
const cacheKey = `${url}:${extractSubtitles}`

if (cache.has(cacheKey)) {
  return res.json(cache.get(cacheKey))
}
```

### Rate Limiting

Add rate limiting to prevent abuse:

```javascript
import rateLimit from 'express-rate-limit'

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
})

app.use('/api/extract', limiter)
```

## References

- [yt-dlp GitHub](https://github.com/yt-dlp/yt-dlp)
- [yt-dlp Documentation](https://github.com/yt-dlp/yt-dlp#readme)
- [Supported Sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md)
