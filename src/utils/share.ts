import { SHARE } from '../config/site'

/** The link to share: SHARE.url if set, otherwise the current page (minus preview flags). */
export function getShareUrl(): string {
  if (SHARE.url) return SHARE.url
  const url = new URL(window.location.href)
  url.hash = ''
  url.searchParams.delete('preview')
  return url.toString()
}

export function getShareData(): ShareData {
  return { title: SHARE.title, text: SHARE.text, url: getShareUrl() }
}

export function canNativeShare(data: ShareData = getShareData()): boolean {
  return typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))
}

/**
 * Opens the device share sheet. Resolves `true` if shared, `false` if the
 * visitor closed it, and throws if sharing isn't possible.
 */
export async function nativeShare(data: ShareData = getShareData()): Promise<boolean> {
  try {
    await navigator.share(data)
    return true
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false
    throw err
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to the legacy path */
  }
  // Legacy fallback (older in-app browsers).
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))
}

/** Opens a URL in a new tab/popup without giving it access to this page. */
export function openExternal(url: string, popup = false) {
  const features = popup ? 'noopener,noreferrer,width=640,height=560' : 'noopener,noreferrer'
  window.open(url, '_blank', features)
}

export const SHARE_TARGETS = {
  facebook: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  messengerApp: (url: string) => `fb-messenger://share/?link=${encodeURIComponent(url)}`,
  messengerWeb: 'https://www.messenger.com/',
  instagramWeb: 'https://www.instagram.com/direct/inbox/',
}
