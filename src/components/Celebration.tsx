import { motion } from 'framer-motion'
import { memo, useMemo, type CSSProperties } from 'react'

/**
 * Christmas Day overlay: warm light orbs drifting upward and a soft golden
 * wash. Slow and low-contrast by design — nothing flashes.
 */
export const Celebration = memo(function Celebration() {
  const orbs = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(i * 37.719 + n * 11.13) * 24634.6345
          return x - Math.floor(x)
        }
        const size = 10 + r(1) * 34
        return {
          left: `${r(2) * 100}%`,
          width: size,
          height: size,
          animationDuration: `${9 + r(3) * 9}s`,
          animationDelay: `${-r(4) * 14}s`,
          '--drift': `${(r(5) - 0.5) * 160}px`,
        } as CSSProperties
      }),
    [],
  )

  return (
    <motion.div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 2.5 }}>
      <div className="absolute inset-x-0 bottom-0 h-2/3" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgb(255 190 100 / 0.22), transparent 70%)' }} />
      {orbs.map((style, i) => (
        <span key={i} className="celebration-orb" style={style} />
      ))}
    </motion.div>
  )
})
