# A Little Christmas Surprise 🎄

A cinematic, shareable Christmas page. It opens on a dark, moonlit sky. One tap sends Santa's sleigh in from the distance on a curving path, swooping close past the camera and trailing gold sparkles. As he passes, the tree lights switch on one by one, the night brightens, the star ignites in a burst of gold, and the headline and a live countdown to Christmas morning appear.

Built with **React + TypeScript + Vite**, **Tailwind CSS v4**, **Three.js via React Three Fiber + Drei**, **Framer Motion** and **Lucide** icons.

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build at http://localhost:4173 |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |
| `npm run capture:preview` | Re-render the Facebook preview image from the live scene (see below) |

Preview the Christmas Day celebration any time with **`?preview=christmas`**, e.g. `http://localhost:5173/?preview=christmas`.

---

## Customising

Almost everything lives in **`src/config/site.ts`**.

### Countdown date

```ts
export const COUNTDOWN_TARGET = { year: 2026, monthIndex: 11, day: 25, hour: 0, minute: 0, second: 0 }
```

`monthIndex` is 0-based (`11` = December). The countdown uses each visitor's own local time. It never goes negative: at zero, and on any visit after the date, it shows **"Merry Christmas!"** with the celebration.

### Messages

Edit `MESSAGES` in `src/config/site.ts`: intro line, button label, headline, supporting text, closing line, and the Christmas Day wording. The last two words of the headline are drawn in gold automatically, so you can change the wording freely.

### Opening sequence (two phases)

**Phase one** waits for the visitor: the dark night sky, the teaser line, and the softly glowing **Open Your Christmas Surprise** button.

**Pressing the button** sends Santa's sleigh in from the distance. He curves round towards the camera and swoops close past it, trailing gold sparkles, while the camera glides down and the tree lights switch on one by one.

**Phase two** opens as he flies off: the star ignites in a burst of gold, then the headline, countdown and buttons appear (about 6½ seconds after the click). **Replay the Magic** rewinds to the sky and plays the flight again.

The timings live in `OPENING` at the top of `src/components/scene/opening.tsx`, and the flight path in `ARRIVAL` in `src/components/scene/SantaSleigh.tsx`. With reduced motion turned on, the page is paused, or the 3D scene can't run, the button opens phase two directly, without the flight.

### Creator credit

```ts
export const CREATOR = { prefix: 'Created by ', name: 'Santal Dev', url: 'https://santaldev.com/' }
```

The link opens in a new tab with `rel="noopener noreferrer"`.

### Share text

`SHARE` in `src/config/site.ts` sets the title and text passed to the phone's share sheet. Leave `url` empty to share the current page.

### "Share with friends" menu

The **Share with friends** button opens a menu (`src/components/ShareWithFriends.tsx`):

| Option | What happens |
| --- | --- |
| Facebook | Opens Facebook's share dialog with your link (post to feed, story, or send) |
| Messenger | Phones: opens the Messenger app with the link. Desktop: copies the link and opens messenger.com |
| Instagram | Phones: opens the phone's share sheet, where Instagram is listed (DM or story). Desktop: copies the link and opens Instagram's inbox to paste it |
| Copy link | Copies the link |
| More apps… | The phone's own share sheet (shown only where supported) |

Instagram has no "share this link" web address, so the link can't be pre-filled into Instagram directly. That's why it uses the share sheet or the clipboard. The share URLs live in `src/utils/share.ts`.

### Background music

The music never autoplays. It starts when the visitor presses **Open Your Christmas Surprise**, keeps playing while they explore, and isn't restarted by **Replay the Magic**. The controls at the top right play and pause it, show small moving bars while it plays, and mute or unmute it once it has started.

- **Your own track:** put a music file you have the rights to use at **`public/audio/christmas-background.mp3`**, then rebuild (`npm run build`, or restart `npm run dev`). It's detected automatically when you build.
- **No file (the current setup):** a soft music-box *Jingle Bells* (James Lord Pierpont, 1857, public domain) is synthesised in the browser instead, so there is never a missing-file error.
- **A different file name:** set `MUSIC_SRC` in `src/config/site.ts`, e.g. `'/audio/my-song.mp3'`. The volume is `MUSIC_VOLUME`, between 0 and 1.

If the file can't be played, the page falls back to the music box. If audio is blocked entirely, the music button shows "Music unavailable" and nothing else is affected.

### Donation details

Near the bottom of the page, "Support Santal Dev" shows a short message and a **Donate** button. Tapping it opens a **Send Money** popup with the bKash, Nagad and DBBL details, each with a **Copy** button. Escape, the ✕ button or a tap outside closes it.

All payment details live in **`src/config/donation.ts`**:

- **Change a number:** edit its `value`. The **Copy** button copies exactly that text.
- **Remove an option:** delete its entry from `methods`.
- **Hide the whole section:** set `enabled: false`.
- **Change the wording:** edit `heading`, `text`, `buttonLabel`, `dialogTitle`, `dialogText`, `safetyNote`, or each method's `label` and `instruction`.

The page only shows the details and lets visitors copy them. Nothing is sent to any service, stored in the browser, or tracked, and the page never says a donation was received.

---

## Facebook / Messenger link preview

Link-preview crawlers don't run JavaScript, so the Open Graph tags are static in **`index.html`**:

| Tag | Value |
| --- | --- |
| `og:title` | A Little Christmas Surprise 🎄 |
| `og:description` | Someone sent you a little Christmas magic. Open it! |
| `og:image` | `/og-image.jpg` (1200×630 JPG: Santa's sleigh, lights, snow and "Christmas is Almost Here!") |
| `og:url` | https://christmas-surprise-two.vercel.app/ |
| `og:type` | website |

**To change the title or description,** edit them in `index.html`: the title is in `<title>`, `og:title` and `twitter:title`; the description is in `meta name="description"`, `og:description` and `twitter:description`. Keep each set matching.

**The URL is filled in at build time.** Facebook requires absolute URLs, so `%SITE_URL%` in `index.html` is replaced during `npm run build`:

1. If the `SITE_URL` environment variable is set, it is used, e.g. `SITE_URL=https://merry.example.com npm run build`.
2. Otherwise, on Vercel, your project's production domain is used automatically (`VERCEL_PROJECT_PRODUCTION_URL`).
3. Otherwise the production URL `https://christmas-surprise-two.vercel.app` is used (`PRODUCTION_URL` in `vite.config.ts`).

`SITE_URL` must be a public `https://` address. The build stops with an error for `http://` or localhost URLs, because Facebook can't fetch those.

For a custom domain on Vercel, add `SITE_URL` under **Project → Settings → Environment Variables** and redeploy.

**To change the preview image,** do either of these:
- Replace `public/og-image.jpg` with your own 1200×630 JPG, keeping the same name.
- Or use a screenshot of the scene: run `npm run build && npm run preview`, then in a second terminal run `npm run capture:preview`. It writes `public/images/christmas-preview.jpg`; point `og:image` and `twitter:image` in `index.html` at that file to use it.

**After deploying,** paste your URL into the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) and click **Scrape Again**. Facebook caches previews, so do this again whenever you change the tags or the image.

> Messenger shows the link as a preview card. Tapping it opens the page in Messenger's in-app browser (or the phone's browser), where the 3D scene plays. The animation does not play inside the chat itself.

---

## Deploying to Vercel

**From the dashboard:**
1. Push this folder to a GitHub, GitLab or Bitbucket repository.
2. On [vercel.com/new](https://vercel.com/new), import the repository. Vercel detects Vite automatically: build command `npm run build`, output directory `dist`.
3. Click **Deploy**.
4. Run your production URL through the Facebook Sharing Debugger (above).

**From the command line:**
```bash
npm i -g vercel
vercel          # first run links the project and makes a preview deployment
vercel --prod   # production deployment
```

Preview deployments may be behind Vercel's login, which Facebook can't read. Share the **production** URL.

---

## Project structure

```
src/
  config/site.ts               ← all customisable text, dates, links and music
  config/donation.ts           ← donation / payment details (edit or remove here)
  App.tsx                      ← state: intro → reveal, pause, replay, celebration
  components/
    ChristmasIntro.tsx         opening overlay: teaser line, "Open Your Christmas Surprise", countdown teaser
    ChristmasMessage.tsx       headline, supporting and closing text
    Countdown.tsx              four animated cards (no layout shift)
    ShareButton.tsx            "Send this surprise": Web Share API → clipboard fallback
    ShareWithFriends.tsx       "Share with friends" menu: Facebook, Messenger, Instagram, copy
    AnimationControls.tsx      top-right controls: music + pause/resume animations
    MusicPlayer.tsx            background music (file or music box), play/pause, mute, indicator
    DonationSection.tsx        "Support Santal Dev" + Donate button → Send Money popup with Copy buttons
    CreatorCredit.tsx          "Created by Santal Dev"
    Celebration.tsx            Christmas Day light orbs
    scene/                     ← lazy-loaded 3D chunk
      ChristmasScene.tsx       <Canvas>, lighting that brightens with the tree, reflections, quality, perf monitor
      opening.tsx              the opening timeline: Santa's arrival, lights, star, reveal, replay
      ChristmasTree.tsx        instanced boughs, ornaments, garland, lights that switch on in turn, star, presents
      SantaSleigh.tsx          custom sleigh, Santa and reindeer team, arrival flight + later passes
      Snowfall.tsx             3-layer GPU snow (shader-animated points)
      MagicParticles.tsx       star burst, golden motes around the tree, celebration blooms, sleigh trail
      NightSky.tsx             gradient sky, twinkling stars, moon
      Landscape.tsx            snow ground, hills, mountains, instanced forest
      CameraRig.tsx            sky → tree camera glide, gentle drift, parallax
      cameraPoses.ts           responsive layout modes, camera poses, Santa/moon placement
      shared.tsx               pause-aware scene clock, helpers
    ui/                        CSS snow, no-WebGL fallback, error boundary
  hooks/                       useChristmasCountdown, useReducedMotion, useMusicPlayer
  utils/                       countdown maths, device quality tiers, music box
public/
  og-image.jpg                  Open Graph image (Facebook / Messenger preview)
  images/christmas-preview.jpg  Screenshot of the scene (alternative preview image)
  images/apple-touch-icon.png   home-screen icon
  favicon.svg
  audio/                        christmas-background.mp3 goes here (see audio/README.md)
scripts/capture-preview.mjs     regenerates the preview images
```

### Assets

Every 3D model, texture and sound is generated in code: the tree, sleigh, Santa, reindeer, moon texture, glow sprites and music box. Nothing is loaded from external URLs. The only bundled assets are:
- **Fonts:** Fraunces and Manrope via `@fontsource-variable` (SIL Open Font License), served locally.
- **`public/images/christmas-preview.jpg` and `apple-touch-icon.png`:** rendered from this project by `scripts/capture-preview.mjs`.

---

## Performance & accessibility

- The 3D scene is a separate, lazily loaded chunk. The message, countdown and buttons work before it arrives, and keep working if it fails.
- A quality tier (`src/utils/device.ts`) is picked from cores, memory, screen size and pointer type. It scales snow, stars, boughs, forest, the sparkle trail, antialiasing and pixel ratio. Drei's `PerformanceMonitor` lowers the resolution further if the frame rate drops.
- Snow, stars and sparkles are animated in shaders from a single time value. The tree, ornaments and forest are instanced. There are no real-time shadows.
- Every animation runs in React Three Fiber's frame loop. Pausing switches the loop to on-demand rendering, and memoised geometry, materials and textures are disposed on unmount.
- `prefers-reduced-motion` starts the page paused, skips Santa's arrival and the camera glide, and turns off the CSS motion. Visitors can still press play.
- All controls are native buttons with labels, focus rings and 44–56 px tap targets. Focus moves to the headline after the reveal. The countdown uses `role="timer"` so screen readers aren't interrupted every second.
- Glows fade slowly and nothing flashes.
- Without WebGL, an illustrated CSS/SVG scene is shown instead. Without JavaScript, a `<noscript>` message is shown.
# christmas-surprise
