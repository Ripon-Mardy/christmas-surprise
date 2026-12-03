import { memo, useMemo } from 'react'
import { CssSnow } from './CssSnow'

/**
 * Pure CSS/SVG night scene. Shown while the 3D scene loads (`loading`) and as
 * the full backdrop on devices without WebGL (`static`).
 */
export const SceneFallback = memo(function SceneFallback({ variant }: { variant: 'loading' | 'static' }) {
  const stars = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(i * 91.17 + n * 47.3) * 15731.743
          return x - Math.floor(x)
        }
        const s = r(1) < 0.1 ? 3 : 1.5
        return {
          left: `${r(2) * 100}%`,
          top: `${r(3) * 62}%`,
          width: s,
          height: s,
          animationDuration: `${3 + r(4) * 4}s`,
          animationDelay: `${-r(5) * 6}s`,
        }
      }),
    [],
  )

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg, #030816 0%, #0a1734 45%, #1d3560 76%, #2a4475 100%)' }}>
      {stars.map((style, i) => (
        <span key={i} className="css-star" style={style} />
      ))}
      {/* Moon */}
      <div
        className="absolute left-[14%] rounded-full wide:left-[56%]"
        style={{
          top: '12%',
          width: 'clamp(48px, 7vw, 90px)',
          aspectRatio: '1',
          background: 'radial-gradient(circle at 40% 38%, #fffaf0, #e9dfc6 70%, #cfc5ab)',
          boxShadow: '0 0 60px 20px rgb(160 185 240 / 0.25), 0 0 160px 60px rgb(90 116 179 / 0.18)',
        }}
      />
      {/* Hills */}
      <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 1440 400" preserveAspectRatio="none" style={{ height: '34%' }}>
        <path d="M0 140 Q 240 60 480 120 T 960 100 T 1440 130 V400 H0 Z" fill="#d6e1f3" opacity="0.6" />
        <path d="M0 200 Q 360 130 720 190 T 1440 180 V400 H0 Z" fill="#dfe7f5" />
      </svg>

      {variant === 'static' && (
        <>
          {/* Illustrated tree for devices without WebGL */}
          <svg className="absolute left-1/2 -translate-x-1/2 wide:left-[74%]" style={{ bottom: '14%', height: '52%' }} viewBox="0 0 200 260">
            <defs>
              <radialGradient id="fb-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffb766" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ffb766" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="fb-tree" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#2c7550" />
                <stop offset="100%" stopColor="#123d29" />
              </linearGradient>
            </defs>
            <ellipse cx="100" cy="140" rx="99" ry="119" fill="url(#fb-glow)" />
            <rect x="92" y="222" width="16" height="22" fill="#4a2e1c" />
            <path d="M100 18 L132 78 L118 78 L150 132 L132 132 L172 196 L28 196 L68 132 L50 132 L82 78 L68 78 Z" fill="url(#fb-tree)" transform="translate(0 28)" />
            <path d="M58 120 Q100 140 142 112 M44 170 Q100 196 156 162 M36 214 Q100 236 166 210" stroke="#e3c27e" strokeWidth="2" fill="none" opacity="0.9" />
            {[
              [80, 100], [116, 104], [100, 128], [70, 150], [126, 152], [96, 176], [58, 196], [140, 196], [84, 212], [118, 216],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="4.5" fill={i % 3 === 0 ? '#b3202f' : i % 3 === 1 ? '#e9c47a' : '#fff1cf'} />
            ))}
            <path d="M100 6 L106 20 L121 20 L109 29 L114 43 L100 35 L86 43 L91 29 L79 20 L94 20 Z" fill="#ffd77a" />
          </svg>
          <CssSnow count={36} />
        </>
      )}
    </div>
  )
})
