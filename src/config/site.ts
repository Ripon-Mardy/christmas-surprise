/**
 * ─────────────────────────────────────────────────────────────
 *  Everything you are likely to customise lives in this file.
 * ─────────────────────────────────────────────────────────────
 *
 *  - Countdown target date
 *  - All message text
 *  - Creator credit link
 *  - Share text
 *  - Optional music file
 *
 *  Facebook / Messenger preview tags (og:title, og:image, …) live in
 *  `index.html`, because link-preview crawlers do not run JavaScript.
 */

/**
 * Countdown target, in the VISITOR'S local time zone.
 * Month is 0-based in JavaScript: 11 = December.
 */
export const COUNTDOWN_TARGET = {
  year: 2026,
  monthIndex: 11,
  day: 25,
  hour: 0,
  minute: 0,
  second: 0,
} as const

export const MESSAGES = {
  intro: {
    teaser: 'Someone sent you a little Christmas magic…',
    button: 'Open Your Christmas Surprise',
  },
  eyebrow: 'A little surprise for you',
  /** Shown in golden script, with a red ribbon beneath. */
  headline: 'Christmas is Almost Here!',
  supporting: 'A Magical Christmas Experience Awaits You',
  additional: 'Wishing you a season full of joy, love, and beautiful surprises.',
  countdownLabel: 'Until Christmas morning',
  complete: {
    headline: 'Merry Christmas!',
    supporting: 'The wait is over. May today be full of warmth, laughter, and light.',
  },
} as const

export const CREATOR = {
  prefix: 'Created by ',
  name: 'Santal Dev',
  url: 'https://santaldev.com/',
} as const

/** Privacy policy page (a static file: public/privacy.html). */
export const PRIVACY_URL = '/privacy.html'

export const SHARE = {
  title: 'A Little Christmas Surprise 🎄',
  text: 'Open this for a little Christmas magic.',
  /** Leave empty to share the page the visitor is on (recommended). */
  url: '',
} as const

/**
 * Background music. It never autoplays: it starts when the visitor presses
 * "Open Your Christmas Surprise", and the music button plays/pauses and mutes it.
 *
 *  - Put a music file you have the rights to use at
 *    `public/audio/christmas-background.mp3` and rebuild: it is picked up automatically.
 *  - Without that file, a gentle music-box "Jingle Bells" (public domain, 1857)
 *    is synthesised in the browser instead. No file needed.
 *  - To use a different file name, replace the value below with its path,
 *    e.g. '/audio/my-song.mp3' (or `null` to always use the music box).
 */
export const MUSIC_SRC: string | null = __MUSIC_FILE__

/** Volume for the music file, 0–1. */
export const MUSIC_VOLUME = 0.45
