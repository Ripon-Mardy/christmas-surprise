import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Marked placeholder used until a real deployed URL is known. Never a real domain. */
const PLACEHOLDER_URL = 'https://YOUR_DEPLOYED_DOMAIN'

/**
 * Absolute HTTPS base URL for the link-preview tags in index.html
 * (Facebook requires absolute og:image / og:url).
 * Priority: SITE_URL env var → Vercel's production domain → placeholder.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.SITE_URL?.trim()
  if (explicit) {
    const url = explicit.replace(/\/+$/, '')
    if (!/^https:\/\//i.test(url) || /\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url)) {
      throw new Error(`SITE_URL must be your public https:// address (got "${explicit}"). Facebook can't read http:// or localhost URLs.`)
    }
    return url
  }
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (vercel) return `https://${vercel}`
  return PLACEHOLDER_URL
}

function siteUrlPlugin(): Plugin {
  const url = resolveSiteUrl()
  return {
    name: 'site-url',
    configResolved(config) {
      if (config.command === 'build' && url === PLACEHOLDER_URL) {
        config.logger.warn(
          `\n⚠  Link-preview tags use the placeholder ${PLACEHOLDER_URL}.\n` +
            '   Set SITE_URL=https://your-domain (or deploy on Vercel) so Facebook/Messenger previews work.\n',
        )
      }
    },
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

/**
 * Background music file. If public/audio/christmas-background.mp3 exists it is used;
 * otherwise the site plays its built-in music box (so there is never a failed request).
 */
const MUSIC_FILE = 'audio/christmas-background.mp3'
const musicFile = existsSync(new URL(`./public/${MUSIC_FILE}`, import.meta.url)) ? `/${MUSIC_FILE}` : null

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), siteUrlPlugin()],
  define: {
    __MUSIC_FILE__: JSON.stringify(musicFile),
  },
  build: {
    // three.js is large by nature; it lives in its own lazily-loaded chunk.
    chunkSizeWarningLimit: 1200,
  },
})
