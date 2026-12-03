import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Gift, HeartHandshake, Landmark, ShieldCheck, Smartphone, X } from 'lucide-react'
import { memo, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DONATION, type DonationMethod } from '../config/donation'
import { copyText } from '../utils/share'

/** Subtle per-provider accent (colour only — no logos). */
const ACCENT: Record<DonationMethod['id'], string> = {
  bkash: '#e2136e',
  nagad: '#f7941d',
  dbbl: '#1f8a4c',
}

const EASE = [0.22, 1, 0.36, 1] as const

const PaymentCard = memo(function PaymentCard({ method, index }: { method: DonationMethod; index: number }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async () => {
    const ok = await copyText(method.value)
    setState(ok ? 'copied' : 'failed')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2600)
  }

  const Icon = method.id === 'dbbl' ? Landmark : Smartphone
  const accent = ACCENT[method.id]
  const labelId = `donation-${method.id}`

  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 + index * 0.08, ease: EASE }}
      className="donation-card relative overflow-hidden rounded-2xl p-4 sm:p-5"
      style={{ ['--accent' as string]: accent }}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${accent}26`, boxShadow: `inset 0 0 0 1px ${accent}66` }}>
          <Icon className="size-4 text-snow" aria-hidden="true" />
        </span>
        <h3 className="text-base font-bold leading-tight text-snow">{method.name}</h3>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p id={labelId} className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-frost/75">
            {method.label}
          </p>
          <p aria-labelledby={labelId} className="mt-0.5 select-all break-all font-mono text-[1.3rem] font-semibold tracking-wider text-gold-bright tabular-nums sm:text-[1.45rem]">
            {method.value}
          </p>
        </div>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy ${method.name} ${method.label.toLowerCase()} ${method.value}`}
          className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition active:scale-[0.98] ${
            state === 'copied' ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-300/40' : 'btn-ghost hover:border-gold/70 hover:text-gold-bright'
          }`}
        >
          {state === 'copied' ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {state === 'copied' ? 'Copied' : 'Copy'}
        </button>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-frost/80">{method.instruction}</p>
      <p role="status" aria-live="polite" className="min-h-0 text-xs text-emerald-200/90 empty:hidden">
        {state === 'copied' ? `${method.name} number copied to your clipboard.` : state === 'failed' ? 'Couldn’t copy automatically. Select the number to copy it.' : ''}
      </p>
    </motion.li>
  )
})

/** Accessible popup with the Send Money / bank details. Escape, the ✕ button or a tap outside closes it. */
function DonationDialog({ onClose }: { onClose: () => void }) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      // Keep keyboard focus inside the popup.
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])'))
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus({ preventScroll: true })
    }
  }, [onClose])

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-[#02050f]/75 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.98, transition: { duration: 0.2 } }}
        transition={{ duration: 0.45, ease: EASE }}
        className="relative flex max-h-[92svh] w-full max-w-lg flex-col overflow-hidden rounded-t-[2rem] border border-gold/25 bg-[#0a1430]/95 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.85)] sm:rounded-[2rem]"
      >
        <div className="flex items-start gap-3 border-b border-white/8 px-5 pb-4 pt-5 sm:px-6">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/35 bg-gold/10">
            <HeartHandshake className="size-5 text-gold-bright" strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-2xl font-light italic leading-tight text-snow">
              {DONATION.dialogTitle}
            </h2>
            <p className="mt-1 text-sm text-frost/80">{DONATION.dialogText}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-autofocus
            aria-label="Close"
            className="btn-ghost -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-snow transition hover:border-gold/70 hover:text-gold-bright active:scale-95"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          <ul className="flex flex-col gap-3">
            {DONATION.methods.map((m, i) => (
              <PaymentCard key={m.id} method={m} index={i} />
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-frost/75">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold/80" aria-hidden="true" />
            {DONATION.safetyNote}
          </p>
        </div>
        <div className="pb-[env(safe-area-inset-bottom)]" />
      </motion.div>
    </motion.div>,
    document.body,
  )
}

/** "Donate" button that opens the popup with the details. Nothing is sent, stored or verified. */
export function DonateButton({ className = '', variant = 'ghost' }: { className?: string; variant?: 'ghost' | 'gold' }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!DONATION.enabled || DONATION.methods.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-6 text-sm tracking-wide transition active:scale-[0.98] ${
          variant === 'gold' ? 'btn-gold font-bold hover:brightness-110' : 'btn-ghost font-semibold hover:border-gold/70 hover:bg-night/70'
        } ${className}`}
      >
        <HeartHandshake
          className={`size-4 transition-transform duration-300 group-hover:scale-110 ${variant === 'gold' ? '' : 'text-gold'}`}
          aria-hidden="true"
        />
        {DONATION.buttonLabel}
      </button>
      <AnimatePresence>{open && <DonationDialog onClose={close} />}</AnimatePresence>
    </>
  )
}

/** Short "Support Santal Dev" note near the bottom of the page (no full-screen height). */
export function DonationNote() {
  if (!DONATION.enabled || DONATION.methods.length === 0) return null
  return (
    <motion.section
      aria-labelledby="donation-heading"
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.8, ease: EASE }}
      className="donation-panel relative mx-auto mt-14 flex w-full max-w-xl flex-col items-center overflow-hidden rounded-3xl px-6 py-7 text-center wide:mx-0 wide:items-start wide:text-left"
    >
      <span aria-hidden="true" className="mb-4 flex size-11 items-center justify-center rounded-full border border-gold/35 bg-gold/10">
        <Gift className="size-5 text-gold-bright" strokeWidth={1.6} />
      </span>
      <h2 id="donation-heading" className="font-display text-2xl font-light italic leading-tight text-snow sm:text-3xl">
        {DONATION.heading}
      </h2>
      <p className="mt-3 text-balance text-sm leading-relaxed text-snow/85 sm:text-base">{DONATION.text}</p>
      <DonateButton variant="gold" className="mt-6 px-8" />
    </motion.section>
  )
}
