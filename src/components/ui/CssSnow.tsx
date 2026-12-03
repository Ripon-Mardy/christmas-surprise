import { memo, useMemo, type CSSProperties } from 'react'

/** Lightweight CSS snowfall for the intro overlay and the no-WebGL fallback. */
export const CssSnow = memo(function CssSnow({ count = 40 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453
          return x - Math.floor(x)
        }
        const size = 2 + r(1) * 5
        return {
          left: `${r(2) * 100}%`,
          width: size,
          height: size,
          opacity: 0.35 + r(3) * 0.55,
          animationDuration: `${9 + r(4) * 12}s`,
          animationDelay: `${-r(5) * 20}s`,
          '--drift': `${(r(6) - 0.5) * 120}px`,
        } as CSSProperties
      }),
    [count],
  )
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {flakes.map((style, i) => (
        <span key={i} className="css-flake" style={style} />
      ))}
    </div>
  )
})
