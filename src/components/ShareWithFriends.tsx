import { AnimatePresence, motion } from 'framer-motion'
import { Check, Link2, Share2, Users } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import {
  canNativeShare,
  copyText,
  getShareData,
  getShareUrl,
  isMobileDevice,
  nativeShare,
  openExternal,
  SHARE_TARGETS,
} from '../utils/share'
import { FacebookIcon, InstagramIcon, MessengerIcon } from './ui/BrandIcons'
import { Toast } from './ui/Toast'

interface Option {
  key: string
  label: string
  hint: string
  icon: ReactNode
  run: () => Promise<string | null> // returns a status message, or null for none
}

/**
 * "Share with friends": a small menu that sends the link to Facebook,
 * Messenger or Instagram, or copies it.
 *
 * Instagram has no web link-sharing URL, so on phones it opens the device
 * share sheet (where Instagram appears); elsewhere it copies the link and
 * opens Instagram's inbox so it can be pasted into a message.
 */
export function ShareWithFriends({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const announce = useCallback((message: string | null) => {
    if (!message) return
    setStatus(message)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setStatus(null), 4200)
  }, [])

  const close = useCallback((returnFocus = true) => {
    setOpen(false)
    if (returnFocus) trigger.current?.focus()
  }, [])

  // Close on Escape or a click/tap outside.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    // Move focus into the menu for keyboard users.
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, close])

  const copyLink = async (then: string) => ((await copyText(getShareUrl())) ? then : 'Couldn’t copy automatically. Copy the link from the address bar.')

  const options: Option[] = [
    {
      key: 'facebook',
      label: 'Facebook',
      hint: 'Post to your feed or a story',
      icon: <FacebookIcon className="size-6" />,
      run: async () => {
        openExternal(SHARE_TARGETS.facebook(getShareUrl()), true)
        return null
      },
    },
    {
      key: 'messenger',
      label: 'Messenger',
      hint: 'Send it in a chat',
      icon: <MessengerIcon className="size-6" />,
      run: async () => {
        const url = getShareUrl()
        if (isMobileDevice()) {
          // Hand off to the Messenger app; if nothing happens, fall back to copying.
          window.location.href = SHARE_TARGETS.messengerApp(url)
          await new Promise((r) => setTimeout(r, 1500))
          if (document.visibilityState === 'hidden') return null
          return copyLink('Link copied. Open Messenger and paste it into a chat.')
        }
        // Start the copy while this page still has focus, then open the tab inside the click gesture.
        const message = copyLink('Link copied. Paste it into a Messenger chat.')
        openExternal(SHARE_TARGETS.messengerWeb)
        return message
      },
    },
    {
      key: 'instagram',
      label: 'Instagram',
      hint: 'Send in a DM or add to your story',
      icon: <InstagramIcon className="size-6" />,
      run: async () => {
        const data = getShareData()
        if (isMobileDevice() && canNativeShare(data)) {
          try {
            await nativeShare(data) // Instagram appears in the phone's share sheet
            return null
          } catch {
            /* share sheet unavailable — fall through to copying */
          }
        }
        const message = copyLink('Link copied. Paste it into an Instagram message or story.')
        if (!isMobileDevice()) openExternal(SHARE_TARGETS.instagramWeb)
        return message
      },
    },
    {
      key: 'copy',
      label: 'Copy link',
      hint: 'Paste it anywhere',
      icon: <Link2 className="size-5 text-gold-bright" aria-hidden="true" />,
      run: () => copyLink('Link copied. Share the magic! ✨'),
    },
  ]

  const choose = async (option: Option) => {
    close()
    announce(await option.run())
  }

  // Arrow-key navigation between menu items.
  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    const index = items.indexOf(document.activeElement as HTMLElement)
    const move = (to: number) => {
      e.preventDefault()
      items[(to + items.length) % items.length]?.focus()
    }
    if (e.key === 'ArrowDown') move(index + 1)
    else if (e.key === 'ArrowUp') move(index - 1)
    else if (e.key === 'Home') move(0)
    else if (e.key === 'End') move(items.length - 1)
    else if (e.key === 'Tab') close(false)
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full px-6 text-sm font-semibold tracking-wide transition hover:border-gold/70 hover:bg-night/70 active:scale-[0.98]"
      >
        {status ? <Check className="size-4 text-gold" aria-hidden="true" /> : <Users className="size-4 text-gold" aria-hidden="true" />}
        Share with friends
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label="Share with friends"
            onKeyDown={onMenuKeyDown}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.15 } }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-full left-1/2 z-50 mb-3 w-[min(19rem,calc(100vw-2rem))] origin-bottom -translate-x-1/2 rounded-3xl border border-gold/25 bg-[#0b1730]/90 p-2 shadow-[0_20px_60px_-12px_rgb(0_0_0/0.75)] backdrop-blur-xl wide:left-0 wide:translate-x-0 wide:origin-bottom-left"
          >
            <p className="px-3 pb-1.5 pt-2 text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-gold/90">Share the magic</p>
            {options.map((o) => (
              <button
                key={o.key}
                type="button"
                role="menuitem"
                onClick={() => choose(o)}
                className="flex min-h-14 w-full items-center gap-3.5 rounded-2xl px-3 py-2 text-left outline-none transition hover:bg-white/8 focus-visible:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-gold-bright"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/8">{o.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-snow">{o.label}</span>
                  <span className="block text-xs text-frost/70">{o.hint}</span>
                </span>
              </button>
            ))}
            {canNativeShare() && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  void nativeShare().catch(() => undefined)
                }}
                className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-t border-white/8 px-3 pt-2 text-xs font-semibold text-frost/80 outline-none transition hover:text-gold-bright focus-visible:text-gold-bright"
              >
                <Share2 className="size-4" aria-hidden="true" />
                More apps…
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Toast message={status} />
    </div>
  )
}
