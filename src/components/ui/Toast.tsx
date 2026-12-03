import { AnimatePresence, motion } from 'framer-motion'
import { createPortal } from 'react-dom'

/**
 * Bottom-of-screen confirmation (e.g. "Link copied"). Rendered in a portal so
 * it never overlaps nearby buttons, and exposed as a polite live region.
 */
export function Toast({ message }: { message: string | null }) {
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
    >
      <AnimatePresence>
        {message && (
          <motion.p
            key={message}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-sm rounded-full border border-gold/30 bg-[#0b1730]/95 px-5 py-3 text-center text-sm font-medium text-snow shadow-[0_12px_40px_-8px_rgb(0_0_0/0.7)] backdrop-blur-md"
          >
            {message}
          </motion.p>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
