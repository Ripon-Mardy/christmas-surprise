import { motion, type Variants } from 'framer-motion'
import { forwardRef } from 'react'
import { MESSAGES } from '../config/site'
import { ChristmasTypography, Ribbon } from './ChristmasTypography'

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.16, delayChildren: 0.15 } },
}

const item: Variants = {
  hidden: { opacity: 0, y: 18, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } },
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
      <ChristmasTypography ref={ref} text={headline} delay={0.35} />
      <div className="mt-3 sm:mt-4">
        <Ribbon delay={1.5}>{supporting}</Ribbon>
      </div>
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
