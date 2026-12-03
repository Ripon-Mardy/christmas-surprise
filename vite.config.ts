import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Production address, used when neither SITE_URL nor Vercel's production domain is set. */
const PRODUCTION_URL = 'https://christmas-surprise-two.vercel.app'

/**
 * Absolute HTTPS base URL for the link-preview tags in index.html
 * (Facebook requires absolute og:image / og:url).
 * Priority: SITE_URL env var → Vercel's production domain → PRODUCTION_URL.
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
  return PRODUCTION_URL
}

function siteUrlPlugin(): Plugin {
  const url = resolveSiteUrl()
  return {
    name: 'site-url',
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
