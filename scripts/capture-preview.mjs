/**
 * Regenerates the link-preview images from the real 3D scene:
 *   public/images/christmas-preview.jpg  (1200×630, Facebook / Messenger)
 *   public/images/apple-touch-icon.png   (180×180)
 *
 * Usage:  npm run build && npm run preview   (in one terminal)
 *         npm run capture:preview            (in another)
 *
 * Needs Google Chrome/Chromium installed. Set CHROME_PATH if it isn't found.
 */
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const BASE = process.env.PREVIEW_URL ?? 'http://localhost:4173'
const out = (p) => fileURLToPath(new URL(`../public/images/${p}`, import.meta.url))
const candidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean)
const executablePath = candidates.find((p) => existsSync(p))
if (!executablePath) throw new Error('Chrome not found — set CHROME_PATH.')

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 })
  await page.goto(BASE, { waitUntil: 'networkidle0' })
  await sleep(2000)
  const [open] = await page.$$('xpath/.//button[contains(., "Open Your Christmas Surprise")]')
  await open.click()
  // Hide interactive UI: the preview shows the scene and the message only.
  await page.addStyleTag({
    content: `nav, footer, main section, main button, main [role=status], main > div > div:last-child p { display: none !important; }`,
  })
  // Wait until the reveal has settled and Santa is crossing the sky.
  await sleep(8200)
  await page.screenshot({ path: out('christmas-preview.jpg'), type: 'jpeg', quality: 88 })
  console.log('✓ public/images/christmas-preview.jpg')

  const icon = await browser.newPage()
  await icon.setViewport({ width: 180, height: 180, deviceScaleFactor: 1 })
  await icon.goto(`${BASE}/favicon.svg`)
  // Full-bleed square: iOS rounds the corners itself.
  await icon.evaluate(() => {
    document.documentElement.style.background = '#050b1c'
    document.querySelector('rect')?.setAttribute('rx', '0')
  })
  await icon.screenshot({ path: out('apple-touch-icon.png'), type: 'png' })
  console.log('✓ public/images/apple-touch-icon.png')
} finally {
  await browser.close()
}
