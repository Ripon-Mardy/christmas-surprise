import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'

/**
 * Background music file. If public/audio/christmas-background.mp3 exists it is used;
 * otherwise the site plays its built-in music box (so there is never a failed request).
 */
const MUSIC_FILE = 'audio/christmas-background.mp3'
const musicFile = existsSync(new URL(`./public/${MUSIC_FILE}`, import.meta.url)) ? `/${MUSIC_FILE}` : null

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __MUSIC_FILE__: JSON.stringify(musicFile),
  },
  build: {
    // three.js is large by nature; it lives in its own lazily-loaded chunk.
    chunkSizeWarningLimit: 1200,
  },
})
