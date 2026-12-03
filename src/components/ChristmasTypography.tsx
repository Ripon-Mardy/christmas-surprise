import { motion } from 'framer-motion'
import { forwardRef, type ReactNode } from 'react'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Sparkles twinkling round the headline. Positions are fixed (not random) so the
 * composition is the same on every visit; percentages of the headline's box.
 */
const SPARKLES: { x: number; y: number; size: number; delay: number; star?: boolean }[] = [
  { x: -4, y: 30, size: 14, delay: 0.2, star: true },
  { x: 16, y: -6, size: 6, delay: 1.4 },
  { x: 34, y: 6, size: 10, delay: 2.6, star: true },
  { x: 52, y: -10, size: 5, delay: 0.8 },
  { x: 70, y: -2, size: 13, delay: 1.9, star: true },
  { x: 88, y: 10, size: 6, delay: 3.1 },
  { x: 102, y: 38, size: 11, delay: 0.5, star: true },
  { x: 96, y: 92, size: 5, delay: 2.2 },
  { x: 74, y: 102, size: 9, delay: 3.6, star: true },
  { x: 42, y: 100, size: 5, delay: 1.1 },
  { x: 10, y: 94, size: 9, delay: 2.9, star: true },
  { x: -3, y: 66, size: 5, delay: 3.9 },
]

function Sparkles() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {SPARKLES.map((s, i) => (
        <span
          key={i}
          className={s.star ? 'title-sparkle title-sparkle-star' : 'title-sparkle'}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        />
      ))}
    </span>
  )
}

/** A little Santa hat, perched on the first letter of the headline. */
function SantaHat() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 78" className="title-hat">
      <defs>
        <linearGradient id="hat-red" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ef3e4f" />
          <stop offset="0.55" stopColor="#c41a2b" />
          <stop offset="1" stopColor="#7d0d17" />
        </linearGradient>
        <radialGradient id="hat-fur" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9dfea" />
        </radialGradient>
      </defs>
      <path d="M10 60 C16 30 40 6 68 8 C85 9 95 22 93 39 L85 38 C82 28 71 22 60 28 C71 37 78 48 82 60 Z" fill="url(#hat-red)" />
      <path d="M24 34 C36 18 52 12 66 12" fill="none" stroke="#ff8f98" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
      <rect x="4" y="54" width="84" height="19" rx="9.5" fill="url(#hat-fur)" />
      <circle cx="91" cy="42" r="9" fill="url(#hat-fur)" />
    </svg>
  )
}

/** The red satin ribbon banner beneath the headline, with notched tails. Carries the subtitle. */
export function Ribbon({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.div
      className="ribbon-wrap mx-auto wide:mx-0 wide:origin-left"
      initial={{ opacity: 0, scaleX: 0.25 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ delay, duration: 1.2, ease: EASE }}
    >
      <span aria-hidden="true" className="ribbon-tail ribbon-tail-left" />
      <span aria-hidden="true" className="ribbon-tail ribbon-tail-right" />
      <motion.p
        className="ribbon-band font-display text-balance"
        style={{ fontVariationSettings: '"SOFT" 100, "opsz" 36' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: delay + 0.5, duration: 0.9, ease: EASE }}
      >
        <span className="ribbon-text">{children}</span>
      </motion.p>
    </motion.div>
  )
}

interface TitleProps {
  text: string
  /** Seconds before the reveal starts. */
  delay?: number
}

/**
 * The headline in golden script: written on from left to right with a soft blur,
 * then floats gently with a warm glow, sparkles round it and a Santa hat on top.
 * Words are separate gold blocks so lines only ever break between words.
 */
export const ChristmasTypography = forwardRef<HTMLHeadingElement, TitleProps>(function ChristmasTypography({ text, delay = 0 }, ref) {
  const [first, ...rest] = text.trim().split(/\s+/)
  return (
    <h1 ref={ref} tabIndex={-1} className="title-script text-balance outline-none">
      <motion.span
        className="relative inline-block"
        initial={{ opacity: 0, clipPath: 'inset(-40% 100% -40% -12%)', filter: 'blur(10px)' }}
        animate={{ opacity: 1, clipPath: 'inset(-40% -12% -40% -12%)', filter: 'blur(0px)' }}
        transition={{ delay, duration: 2, ease: EASE }}
      >
        <span className="title-float relative inline-block">
          <span className="relative inline-block">
            <SantaHat />
            <span className="gold-script">{first}</span>
          </span>
          {rest.map((word, i) => (
            <span key={i}>
              {' '}
              <span className="gold-script">{word}</span>
            </span>
          ))}
          <Sparkles />
        </span>
      </motion.span>
    </h1>
  )
})
