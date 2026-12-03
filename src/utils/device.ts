export type QualityTier = 'low' | 'medium' | 'high'

export interface QualitySettings {
  tier: QualityTier
  dpr: [number, number]
  snowCount: number
  starCount: number
  trailCount: number
  branchCount: number
  antialias: boolean
  forestCount: number
}

const SETTINGS: Record<QualityTier, Omit<QualitySettings, 'tier'>> = {
  low: { dpr: [1, 1.25], snowCount: 700, starCount: 700, trailCount: 220, branchCount: 420, antialias: false, forestCount: 40 },
  medium: { dpr: [1, 1.6], snowCount: 1400, starCount: 1200, trailCount: 360, branchCount: 640, antialias: true, forestCount: 70 },
  high: { dpr: [1, 2], snowCount: 2400, starCount: 1800, trailCount: 480, branchCount: 900, antialias: true, forestCount: 110 },
}

/** Cheap one-off heuristic. A PerformanceMonitor can still lower the DPR later. */
export function detectQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'medium'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory ?? 4
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 600

  if (cores <= 2 || memory <= 2) return 'low'
  if (coarse || small) return cores >= 8 && memory >= 6 ? 'medium' : 'low'
  return cores >= 6 ? 'high' : 'medium'
}

export function getQualitySettings(tier: QualityTier = detectQualityTier()): QualitySettings {
  return { tier, ...SETTINGS[tier] }
}

let webglSupport: boolean | undefined

/** True when a WebGL context can actually be created on this device. */
export function isWebGLAvailable(): boolean {
  if (webglSupport !== undefined) return webglSupport
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    webglSupport = !!gl
    // Release the probe context straight away.
    ;(gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webglSupport = false
  }
  return webglSupport
}
