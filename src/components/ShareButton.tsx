import { Check, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Toast } from './ui/Toast'
import { canNativeShare, copyText, getShareData, nativeShare } from '../utils/share'

type Status = 'idle' | 'copied' | 'error'

/**
 * Opens the native share sheet (Messenger, WhatsApp, …) where supported,
 * otherwise copies the link and confirms on screen and to screen readers.
 */
export function ShareButton({ className = '' }: { className?: string }) {
  const [status, setStatus] = useState<Status>('idle')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const flash = (next: Status) => {
    setStatus(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setStatus('idle'), 3200)
  }

  const onShare = async () => {
    const data = getShareData()
    if (canNativeShare(data)) {
      try {
        await nativeShare(data)
        return
      } catch {
        /* share sheet unavailable here — fall back to copying */
      }
    }
    flash((await copyText(data.url!)) ? 'copied' : 'error')
  }

  return (
    <div className={`relative ${className}`}>
      <button type="button" onClick={onShare} className={`btn-ghost group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full px-6 text-sm font-semibold tracking-wide transition hover:border-gold/70 hover:bg-night/70 active:scale-[0.98]`}>
        {status === 'copied' ? <Check className="size-4 text-gold" aria-hidden="true" /> : <Send className="size-4 text-gold transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />}
        Send this surprise
      </button>

      <Toast message={status === 'copied' ? 'Link copied. Paste it into Messenger ✨' : status === 'error' ? 'Couldn’t copy automatically. Copy the link from the address bar.' : null} />
    </div>
  )
}
