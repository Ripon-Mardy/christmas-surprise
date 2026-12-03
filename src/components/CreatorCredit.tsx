import { CREATOR } from '../config/site'

/** "Created by Santal Dev" — link target lives in src/config/site.ts. */
export function CreatorCredit({ align = 'auto' }: { align?: 'auto' | 'center' }) {
  return (
    <footer className={`relative z-10 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 text-center ${align === 'auto' ? 'wide:text-left' : ''}`}>
      <p className="scene-text text-xs tracking-[0.08em] text-frost/70 sm:text-sm">
        {CREATOR.prefix}
        <a
          href={CREATOR.url}
          target="_blank"
          rel="noopener noreferrer"
          className="relative font-semibold text-gold/90 transition-colors duration-300 after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-gold-bright after:transition-transform after:duration-300 hover:text-gold-bright hover:after:scale-x-100 focus-visible:after:scale-x-100"
        >
          {CREATOR.name}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </footer>
  )
}
