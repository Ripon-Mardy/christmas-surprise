import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { Gift } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { MESSAGES } from '../config/site'
import { useChristmasCountdown } from '../hooks/useChristmasCountdown'
import { describeRemaining } from '../utils/countdown'
import { CreatorCredit } from './CreatorCredit'

interface Props {
  onOpen: () => void
  complete: boolean
  /** False once the visitor has pressed it and Santa is on his way. */
  showButton?: boolean
  /** Focus the button on mount (after "Replay the Magic", whose button disappears). */
  autoFocusButton?: boolean
}

const EASE = [0.22, 1, 0.36, 1] as const

const words: Variants = {
  hidden: {},
  show: { transition: { delayChildren: 0.5, staggerChildren: 0.09 } },
  exit: { opacity: 0, y: -16, filter: 'blur(10px)', transition: { duration: 0.8, ease: EASE } },
}

const word: Variants = {
  hidden: { opacity: 0, y: 14, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1, ease: EASE } },
}

/** Countdown teaser so the opening is useful even before the reveal. */
function Teaser({ complete }: { complete: boolean }) {
  const t = useChristmasCountdown()
  return (
    <p className="scene-text text-xs tracking-wide text-frost/80 sm:text-sm">
      {complete ? (
        <span className="text-gold-bright">{MESSAGES.complete.headline}</span>
      ) : (
        <>
          <span className="font-semibold text-gold-bright">{describeRemaining(t)}</span> until Christmas
        </>
      )}
    </p>
  )
}

/**
 * Phase one's overlay: a quiet teaser line over the sky and, lower down, the
 * button. Pressing it sends Santa flying in close; phase two (the star, headline
 * and countdown) opens as he flies off. The teaser stays up during the flight.
 */
export function ChristmasIntro({ onOpen, complete, showButton = true, autoFocusButton = false }: Props) {
  const teaser = MESSAGES.intro.teaser.split(' ')
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (autoFocusButton) button.current?.focus({ preventScroll: true })
  }, [autoFocusButton])

  return (
    <motion.section
      data-intro
      aria-labelledby="intro-title"
      className="fixed inset-0 z-30 flex flex-col items-center px-6"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.9, delay: 0.2, ease: [0.4, 0, 0.2, 1] } }}
    >
      {/* Light shading at the top and bottom only, so the sky and Santa stay clear. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(180deg, rgb(3 7 20 / 0.55) 0%, transparent 32%, transparent 70%, rgb(3 7 20 / 0.6) 100%)' }}
      />

      <div className="relative mt-[max(11svh,4.5rem)] flex max-w-2xl flex-col items-center text-center wide:mt-[9svh]">
        <motion.div
          aria-hidden="true"
          className="mb-5 flex items-center gap-3 text-gold/80"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.5 } }}
          transition={{ duration: 1.4, delay: 0.2, ease: EASE }}
        >
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/70" />
          <span className="text-sm">✦</span>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-gold/70" />
        </motion.div>

        <motion.h1
          id="intro-title"
          variants={words}
          initial="hidden"
          animate="show"
          exit="exit"
          className="scene-text font-display text-[clamp(1.6rem,6.2vw,3rem)] font-light italic leading-tight text-snow"
          style={{ fontVariationSettings: '"SOFT" 100, "opsz" 144' }}
        >
          {teaser.map((w, i) => (
            <motion.span key={i} variants={word} className="inline-block whitespace-pre">
              {w}
              {i < teaser.length - 1 ? ' ' : ''}
            </motion.span>
          ))}
        </motion.h1>
      </div>

      <motion.div
        className="relative mt-auto flex flex-col items-center gap-4"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12, transition: { duration: 0.5 } }}
        transition={{ duration: 1.2, delay: 1.4, ease: EASE }}
      >
        <AnimatePresence initial={false}>
          {showButton && (
            <motion.div
              key="open"
              className="flex flex-col items-center gap-4"
              exit={{ opacity: 0, scale: 0.96, filter: 'blur(6px)', transition: { duration: 0.6, ease: EASE } }}
            >
              <button
                ref={button}
                type="button"
                onClick={onOpen}
                className="btn-gold btn-invite shimmer relative inline-flex min-h-14 items-center gap-3 overflow-hidden rounded-full px-7 text-base font-bold tracking-wide transition hover:brightness-110 active:scale-[0.98] sm:px-9 sm:text-lg"
              >
                <Gift className="size-5" strokeWidth={1.75} aria-hidden="true" />
                {MESSAGES.intro.button}
              </button>
              <Teaser complete={complete} />
            </motion.div>
          )}
        </AnimatePresence>
        <CreatorCredit align="center" />
      </motion.div>
    </motion.section>
  )
}
