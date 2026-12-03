import { useId } from 'react'

/** Simple brand glyphs for the share menu (Lucide ships no brand logos). */

export function FacebookIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        d="M13.4 24v-8.4h2.8l.5-3.3h-3.3v-2.1c0-.9.4-1.8 1.9-1.8h1.5V5.6s-1.4-.2-2.7-.2c-2.7 0-4.5 1.6-4.5 4.6v2.3H6.6v3.3h3V24z"
        fill="#fff"
      />
    </svg>
  )
}

export function MessengerIcon({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="20%" cy="100%" r="110%">
          <stop offset="0%" stopColor="#0099FF" />
          <stop offset="60%" stopColor="#A033FF" />
          <stop offset="90%" stopColor="#FF5280" />
          <stop offset="100%" stopColor="#FF7061" />
        </radialGradient>
      </defs>
      <path d="M12 1.5C6.1 1.5 1.5 5.8 1.5 11.3c0 2.9 1.2 5.4 3.2 7.1v3.6l3.3-1.8c1.2.3 2.6.5 4 .5 5.9 0 10.5-4.3 10.5-9.4S17.9 1.5 12 1.5z" fill={`url(#${id})`} />
      <path d="M5.8 14.2l3.2-5 3 2.3 3.2-2.4-3.2 5-3-2.3z" fill="#fff" />
    </svg>
  )
}

export function InstagramIcon({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="28%" cy="105%" r="130%">
          <stop offset="0%" stopColor="#FFD776" />
          <stop offset="18%" stopColor="#F9A23B" />
          <stop offset="45%" stopColor="#E1306C" />
          <stop offset="75%" stopColor="#C13584" />
          <stop offset="100%" stopColor="#5851DB" />
        </radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="23" height="23" rx="6.5" fill={`url(#${id})`} />
      <rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="1.9" />
      <circle cx="16.4" cy="7.6" r="1.05" fill="#fff" />
    </svg>
  )
}
