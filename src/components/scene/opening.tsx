import { useFrame, useThree } from '@react-three/fiber'
import { createContext, useContext, useEffect, useRef, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'
import { useSceneTime } from './shared'

/**
 * ─────────────────────────────────────────────────────────────
 *  The opening, in two phases.
 * ─────────────────────────────────────────────────────────────
 *  Phase one  "The magical night": out of the dark, the stars fade in, the snow
 *             begins and the moon slowly brightens (OPENING.dawnSeconds); the teaser
 *             line and the "Open Your Christmas Surprise" button. The scene waits here.
 *
 *  On click (seconds after the click):
 *  0.2  the camera starts gliding down from the sky towards the tree
 *  0.3  Santa's sleigh appears far away and flies towards the camera on a curved path
 *  …    he swoops close past the camera while the tree lights switch on one by one
 *       and the village windows light up house by house
 *  ~6   as he flies off, the star ignites with a burst of gold → phase two:
 *       the headline and countdown reveal. Later he returns every so often.
 *
 * "Replay the Magic" rewinds to the sky and plays the flight again.
 */
export const OPENING = {
  /** Seconds for the night to fade in on first load (stars, moon, snow). */
  dawnSeconds: 3.2,
  cameraStart: 0.2,
  /** Seconds the camera glide takes. */
  cameraSeconds: 6.2,
  /** Used to finish quickly if phase two is forced early (e.g. by the fail-safe timer). */
  cameraSecondsFast: 2.4,
  flightStart: 0.3,
  flightSeconds: 7.2,
  /** Flight progress window during which the tree lights come on (the star is last). */
  lightsFrom: 0.3,
  lightsTo: 0.88,
  lightsSecondsFast: 1.8,
  rewindSeconds: 1.5,
} as const

export type OpeningStage = 'waiting' | 'arriving' | 'revealed'

export interface OpeningState {
  mode: 'opening' | 'rewind' | 'idle'
  /** First-load fade-in of the night, 0 → 1 (always 1 when paused / reduced motion). */
  dawn: number
  /** Seconds since the visitor pressed the button (this run). */
  t: number
  /** Camera progress 0 → 1 (sky → tree), linear; consumers ease it. */
  cam: number
  camRate: number
  /** Sequential light-up progress 0 → 1 (the star ignites at 1). */
  lit: number
  /** Arrival-flight progress 0 → 1, or -1 when the arrival flight is not on screen. */
  flight: number
  /** Scene time at which the star ignited (drives the gold burst), -1 if not yet. */
  burstAt: number
  /** Scene time at which the arrival flight ended (periodic passes count from here). */
  idleSince: number
  /** Bumped on every replay so components can reset. */
  run: number
}

const OpeningContext = createContext<MutableRefObject<OpeningState> | null>(null)

export function useOpening() {
  const ctx = useContext(OpeningContext)
  if (!ctx) throw new Error('useOpening must be used inside <OpeningDirector>')
  return ctx
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

interface DirectorProps {
  /** 'waiting' for the click, 'arriving' while Santa flies in, 'revealed' once phase two is up. */
  stage: OpeningStage
  /** Incremented by "Replay the Magic". */
  runKey: number
  /** Paused or reduced motion: jump straight to the end state instead of animating. */
  still: boolean
  /** Called once per run, as the star ignites at the end of Santa's flight. */
  onReveal: () => void
  children: ReactNode
}

/** Runs the opening timeline and shares it with the camera, tree, sleigh and particles. */
export function OpeningDirector({ stage, runKey, still, onReveal, children }: DirectorProps) {
  const time = useSceneTime()
  const invalidate = useThree((s) => s.invalidate)
  const state = useRef<OpeningState>({ mode: 'opening', dawn: 0, t: 0, cam: 0, camRate: 0, lit: 0, flight: -1, burstAt: -1, idleSince: 0, run: runKey })
  const revealed = useRef(false)
  const props = useRef({ stage, still, onReveal })
  useEffect(() => {
    props.current = { stage, still, onReveal }
    invalidate()
  }, [stage, still, onReveal, invalidate])

  // A replay rewinds the camera and lights before flying again.
  useEffect(() => {
    const s = state.current
    if (s.run === runKey) return
    s.run = runKey
    s.mode = 'rewind'
    s.flight = -1
    s.burstAt = -1
    revealed.current = false
    invalidate()
  }, [runKey, invalidate])

  useFrame((_, delta) => {
    const s = state.current
    const { stage, still, onReveal } = props.current
    const dt = Math.min(delta, 1 / 20)
    const now = time.current

    s.dawn = still ? 1 : Math.min(1, s.dawn + dt / OPENING.dawnSeconds)

    const reveal = () => {
      if (revealed.current) return
      revealed.current = true
      onReveal()
    }

    // Paused / reduced motion: no flight — show the finished scene as soon as the visitor opens it.
    if (still) {
      if (s.mode === 'rewind') {
        s.mode = 'opening'
        s.t = 0
        s.cam = s.lit = s.camRate = 0
      }
      if (stage !== 'waiting' && s.mode !== 'idle') {
        s.mode = 'idle'
        s.cam = s.lit = 1
        s.flight = -1
        s.idleSince = now
        s.burstAt = now
        invalidate()
      }
      if (s.mode === 'idle' && stage !== 'waiting') reveal()
      return
    }

    if (s.mode === 'rewind') {
      s.cam = Math.max(0, s.cam - dt / OPENING.rewindSeconds)
      s.lit = Math.max(0, s.lit - dt / (OPENING.rewindSeconds * 0.6))
      if (s.cam === 0 && s.lit === 0) {
        s.mode = 'opening'
        s.t = 0
        s.camRate = 0
      }
      return
    }

    if (s.mode === 'opening') {
      // Phase one: hold on the sky until the visitor presses the button.
      if (stage === 'waiting') return

      // Normally phase two follows the flight; if it was forced early, catch up quickly.
      const fast = stage === 'revealed'
      s.t += dt

      if (s.t >= OPENING.cameraStart) {
        const target = 1 / (fast ? OPENING.cameraSecondsFast : OPENING.cameraSeconds)
        s.camRate = THREE.MathUtils.damp(s.camRate, target, fast ? 2.5 : 4, dt)
        s.cam = Math.min(1, s.cam + s.camRate * dt)
      }

      const u = (s.t - OPENING.flightStart) / OPENING.flightSeconds
      s.flight = u >= 0 && u <= 1 ? u : -1

      const litByFlight = clamp01((u - OPENING.lightsFrom) / (OPENING.lightsTo - OPENING.lightsFrom))
      s.lit = Math.max(litByFlight, fast ? Math.min(1, s.lit + dt / OPENING.lightsSecondsFast) : s.lit)

      if (u > 1) {
        s.mode = 'idle'
        s.flight = -1
        s.idleSince = now
      }
    } else {
      // Idle: finish any remaining camera/light travel at a relaxed pace.
      if (s.cam < 1) s.cam = Math.min(1, s.cam + dt / OPENING.cameraSecondsFast)
      if (s.lit < 1) s.lit = Math.min(1, s.lit + dt / OPENING.lightsSecondsFast)
    }

    // The star ignites with its burst of gold as Santa flies off → phase two.
    if (s.lit >= 1 && s.burstAt < 0) {
      s.burstAt = now
      reveal()
    }
  }, -9)

  return <OpeningContext.Provider value={state}>{children}</OpeningContext.Provider>
}
