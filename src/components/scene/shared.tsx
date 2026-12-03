import { useFrame } from '@react-three/fiber'
import { createContext, useContext, useEffect, useRef, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'

/**
 * A pause-aware scene clock. Every animated component reads this instead of
 * `state.clock`, so pausing (frameloop="demand") and resuming never causes a jump.
 */
const SceneTimeContext = createContext<MutableRefObject<number> | null>(null)

export function SceneTimeProvider({ children }: { children: ReactNode }) {
  const time = useRef(0)
  // Negative priority: runs before every other useFrame subscriber.
  useFrame((_, delta) => {
    time.current += Math.min(delta, 1 / 20)
  }, -10)
  return <SceneTimeContext.Provider value={time}>{children}</SceneTimeContext.Provider>
}

export function useSceneTime(): MutableRefObject<number> {
  const ctx = useContext(SceneTimeContext)
  if (!ctx) throw new Error('useSceneTime must be used inside <SceneTimeProvider>')
  return ctx
}

/** Disposes GPU resources created with useMemo when the component unmounts. */
export function useDisposable(...items: Array<{ dispose: () => void } | null | undefined>) {
  useEffect(
    () => () => {
      for (const item of items) item?.dispose()
    },
    items,
  )
}

let glowTexture: THREE.Texture | null = null

/** Soft radial glow sprite, generated once on a canvas (no external asset). */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  glowTexture = new THREE.CanvasTexture(canvas)
  glowTexture.colorSpace = THREE.SRGBColorSpace
  return glowTexture
}

/** Deterministic PRNG so the tree looks identical on every visit. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/** Shared soft-disc fragment shader chunk for point sprites. */
export const SOFT_POINT_FRAG = /* glsl */ `
  float softDisc(vec2 uv) {
    float d = length(uv - 0.5);
    return smoothstep(0.5, 0.0, d);
  }
`

/** Tree silhouette: radius of the foliage cone at height fraction h (0 = bottom, 1 = top). */
export const TREE = {
  baseY: 0.85,
  height: 6.9,
  baseRadius: 2.75,
  get topY() {
    return this.baseY + this.height
  },
  radiusAt(h: number) {
    // Slightly concave profile reads more like a real fir than a straight cone.
    return this.baseRadius * Math.pow(1 - h, 1.08) + 0.08
  },
} as const

export const STAR_POSITION = new THREE.Vector3(0, TREE.baseY + TREE.height + 0.42, 0)
