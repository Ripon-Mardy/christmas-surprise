import { motion, type Variants } from 'framer-motion'
import { forwardRef } from 'react'
import { MESSAGES } from '../config/site'

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.16, delayChildren: 0.15 } },
}

const item: Variants = {
  hidden: { opacity: 0, y: 18, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } },
}

/** Renders the last two words of the headline in gold, whatever the wording. */
function AccentHeadline({ text }: { text: string }) {
  const words = text.trim().split(/\s+/)
  const accent = words.slice(-2).join(' ')
  const lead = words.slice(0, -2).join(' ')
  return (
    <>
      {lead && `${lead} `}
      <span className="gold-text">{accent}</span>
    </>
  )
}

interface Props {
  complete: boolean
}

/** Headline + supporting line. All wording comes from src/config/site.ts. */
export const ChristmasMessage = forwardRef<HTMLHeadingElement, Props>(function ChristmasMessage({ complete }, ref) {
  const headline = complete ? MESSAGES.complete.headline : MESSAGES.headline
  const supporting = complete ? MESSAGES.complete.supporting : MESSAGES.supporting

  return (
    <motion.header variants={container} initial="hidden" animate="show" className="scene-text mx-auto max-w-3xl text-center wide:mx-0 wide:text-left">
      <motion.p variants={item} className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.36em] text-gold sm:mb-4 sm:text-xs">
        {MESSAGES.eyebrow}
      </motion.p>
      <motion.h1
        ref={ref}
        tabIndex={-1}
        variants={item}
        className="font-display text-[clamp(2.4rem,8.5vw,5.6rem)] wide:text-[clamp(2.4rem,min(5.4vw,9.5vh),5.8rem)] font-light italic leading-[0.98] tracking-[-0.015em] text-snow outline-none"
        style={{ fontVariationSettings: '"SOFT" 100, "WONK" 0, "opsz" 144' }}
      >
        {complete ? (
          <span className="gold-text not-italic">{headline}</span>
        ) : (
          <AccentHeadline text={headline} />
        )}
      </motion.h1>
      <motion.p variants={item} className="mx-auto mt-4 max-w-xl text-balance wide:mx-0 text-[0.98rem] leading-relaxed text-snow/85 sm:mt-5 sm:text-lg">
        {supporting}
      </motion.p>
    </motion.header>
  )
})

/** The closing line, shown beneath the countdown. */
export function AdditionalMessage() {
  return (
    <motion.p
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.6, duration: 1, ease: [0.22, 1, 0.36, 1] }}
      className="scene-text font-display mx-auto max-w-lg text-balance text-center wide:mx-0 wide:text-left text-base italic text-frost/90 sm:text-lg"
    >
      {MESSAGES.additional}
    </motion.p>
  )
}
