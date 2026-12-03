import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { Fragment, memo } from 'react'
import { MESSAGES } from '../config/site'
import { useChristmasCountdown } from '../hooks/useChristmasCountdown'
import { describeRemaining, padUnit } from '../utils/countdown'

/** One digit that rolls softly when it changes. Fixed width → no layout shift. */
const Digit = memo(function Digit({ value }: { value: string }) {
  return (
    <span className="relative inline-flex h-[1.15em] w-[0.64em] justify-center overflow-hidden [mask-image:linear-gradient(transparent,black_18%,black_82%,transparent)]">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          className="gold-text inline-block"
          initial={{ y: '-55%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '55%', opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
})

const rise: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.94, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
}

const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.8 } },
}

const CountdownCard = memo(function CountdownCard({ value, label }: { value: number; label: string }) {
  const digits = padUnit(value).split('')
  return (
    <motion.div variants={rise} className="glass countdown-card relative flex min-w-0 flex-1 flex-col items-center overflow-hidden rounded-2xl px-1.5 pb-2.5 pt-2 sm:rounded-3xl sm:px-4 sm:pb-4 sm:pt-3.5">
      <span className="font-display text-[clamp(1.9rem,9vw,4.25rem)] wide:text-[clamp(2.4rem,3.6vw,3.6rem)] font-medium leading-none tabular-nums" aria-hidden="true">
        {digits.map((d, i) => (
          <Digit key={digits.length - i} value={d} />
        ))}
      </span>
      <span className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-frost/80 sm:mt-2 sm:text-xs" aria-hidden="true">
        {label}
      </span>
      <span className="sr-only">
        {value} {label}
      </span>
    </motion.div>
  )
})

function Separator() {
  return (
    <motion.span variants={fade} aria-hidden="true" className="font-display -mt-5 shrink-0 text-xl text-gold/60 sm:-mt-7 sm:text-3xl">
      :
    </motion.span>
  )
}

/**
 * Live countdown in four elegant cards: Days : Hours : Minutes : Seconds.
 * The cards rise in one after another, starting `delay` seconds after mount.
 */
export function Countdown({ delay = 0 }: { delay?: number }) {
  const t = useChristmasCountdown()
  const units = [
    { value: t.days, label: 'Days' },
    { value: t.hours, label: 'Hours' },
    { value: t.minutes, label: 'Minutes' },
    { value: t.seconds, label: 'Seconds' },
  ]

  return (
    <motion.section
      aria-labelledby="countdown-label"
      className="w-full"
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { delayChildren: delay, staggerChildren: 0.12 } } }}
    >
      <motion.h2 variants={fade} id="countdown-label" className="mb-3 text-center wide:text-left sm:mb-4">
        <span className="scene-text inline-block rounded-full bg-[#060c1e]/50 px-3.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-gold/90 backdrop-blur-sm sm:text-xs wide:bg-transparent wide:px-0 wide:backdrop-blur-none">
          {MESSAGES.countdownLabel}
        </span>
      </motion.h2>
      {/* role=timer is polite-by-default (silent) so screen readers aren't spammed every second */}
      <motion.div
        role="timer"
        aria-label={describeRemaining(t)}
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1 } } }}
        className="mx-auto flex w-full max-w-2xl items-center gap-1.5 sm:gap-3 wide:mx-0 wide:max-w-xl"
      >
        {units.map((u, i) => (
          <Fragment key={u.label}>
            {i > 0 && <Separator />}
            <CountdownCard value={u.value} label={u.label} />
          </Fragment>
        ))}
      </motion.div>
    </motion.section>
  )
}
