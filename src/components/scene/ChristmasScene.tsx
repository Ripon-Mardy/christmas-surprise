import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { memo, Suspense, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { QualitySettings } from '../../utils/device'
import { CameraRig } from './CameraRig'
import { getIntroCameraPose, getLayoutMode } from './cameraPoses'
import { ChristmasTree } from './ChristmasTree'
import { ChristmasVillage } from './ChristmasVillage'
import { Landscape } from './Landscape'
import { CelebrationBursts, RevealBurst, TreeMotes } from './MagicParticles'
import { NightSky, SKY_COLORS } from './NightSky'
import { SantaSleigh } from './SantaSleigh'
import { OpeningDirector, useOpening, type OpeningStage } from './opening'
import { SceneTimeProvider } from './shared'
import { Snowfall } from './Snowfall'
import { Snowman } from './Snowman'

export interface ChristmasSceneProps {
  /** 'waiting' for the click, 'arriving' while Santa flies in, 'revealed' in phase two. */
  stage: OpeningStage
  /** Incremented by "Replay the Magic" to run the opening again. */
  runKey: number
  paused: boolean
  reducedMotion: boolean
  celebrate: boolean
  quality: QualitySettings
  onReady?: () => void
  /** Called as the star ignites at the end of Santa's flight. */
  onReveal: () => void
}

/** The night brightens as the tree lights come on. */
function SceneLighting() {
  const opening = useOpening()
  const hemi = useRef<THREE.HemisphereLight>(null)
  const ambient = useRef<THREE.AmbientLight>(null)
  useFrame(({ gl }) => {
    const k = THREE.MathUtils.smootherstep(opening.current.lit, 0, 1)
    if (hemi.current) hemi.current.intensity = 0.55 + 0.35 * k
    if (ambient.current) ambient.current.intensity = 0.07 + 0.05 * k
    gl.toneMappingExposure = 0.84 + 0.11 * k
  })
  return (
    <>
      <hemisphereLight ref={hemi} args={['#5a73b8', '#1c2440', 0.9]} />
      <ambientLight ref={ambient} intensity={0.12} color="#9fb2ff" />
    </>
  )
}

/**
 * Reflections for the ornaments, garland and sleigh trim, rendered once from a
 * few warm and cool light panels — no HDR download needed.
 */
function ReflectionEnvironment() {
  return (
    <Environment resolution={64} frames={1} environmentIntensity={0.55}>
      <color attach="background" args={['#04060e']} />
      <Lightformer form="circle" intensity={5} color="#ffb766" position={[0, 2, 6]} scale={5} />
      <Lightformer form="rect" intensity={2.5} color="#ffd9a1" position={[-6, 4, -2]} scale={[3, 8, 1]} rotation-y={Math.PI / 2} />
      <Lightformer form="rect" intensity={1.6} color="#8fa8ff" position={[6, 8, -4]} scale={[4, 4, 1]} rotation-y={-Math.PI / 2} />
      <Lightformer form="ring" intensity={2} color="#fff1d6" position={[0, 9, 0]} scale={3} rotation-x={Math.PI / 2} />
    </Environment>
  )
}

/**
 * Compiles every shader up front, including objects that start hidden (Santa's sleigh,
 * the star flare), so their first appearance doesn't stall a frame mid-animation.
 * Mounted after the reflection environment, whose envMap changes the shader variants.
 */
function ShaderPrewarm() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const hidden: THREE.Object3D[] = []
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o)
          o.visible = true
        }
      })
      // compileAsync builds the programs synchronously, then lets the driver finish them off-thread.
      gl.compileAsync(scene, camera).catch(() => {})
      for (const o of hidden) o.visible = false
    })
    return () => cancelAnimationFrame(id)
  }, [gl, scene, camera])
  return null
}

function SceneContents({ stage, runKey, paused, reducedMotion, celebrate, quality, onReveal }: Omit<ChristmasSceneProps, 'onReady'>) {
  const still = reducedMotion || paused
  return (
    <SceneTimeProvider>
      <OpeningDirector stage={stage} runKey={runKey} still={still} onReveal={onReveal}>
      <color attach="background" args={[SKY_COLORS.zenith]} />
      <fog attach="fog" args={[SKY_COLORS.fog, 34, 200]} />

      <SceneLighting />

      <NightSky starCount={quality.starCount} />
      <Landscape forestCount={quality.forestCount} />
      <ChristmasVillage />
      <Snowman />
      <ChristmasTree branchCount={quality.branchCount} celebrate={celebrate} />
      <TreeMotes count={quality.tier === 'low' ? 40 : quality.tier === 'medium' ? 70 : 110} />
      <Snowfall count={quality.snowCount} />
      <SantaSleigh trailCount={quality.trailCount} />
      <RevealBurst count={quality.tier === 'low' ? 140 : 240} />
      <CelebrationBursts active={celebrate} />

      <CameraRig still={still} />
      <Suspense fallback={null}>
        <ReflectionEnvironment />
        <ShaderPrewarm />
      </Suspense>
      </OpeningDirector>
    </SceneTimeProvider>
  )
}

/**
 * The full 3D environment. Lazy-loaded by the app so the message and countdown
 * render first; pointer-transparent so it never blocks taps on the content.
 */
function ChristmasScene({ onReady, ...props }: ChristmasSceneProps) {
  const { quality, paused } = props
  const [dpr, setDpr] = useState<number>(() => Math.min(window.devicePixelRatio || 1, quality.dpr[1]))
  const intro = getIntroCameraPose(getLayoutMode(window.innerWidth, window.innerHeight))

  return (
    <Canvas
      dpr={dpr}
      frameloop={paused ? 'demand' : 'always'}
      camera={{ fov: intro.fov, near: 0.1, far: 600, position: intro.position.toArray() }}
      gl={{
        antialias: quality.antialias,
        powerPreference: 'high-performance',
        alpha: false,
        stencil: false,
      }}
      onCreated={({ gl }) => {
        // Neutral keeps the blues blue (ACES drifts moonlit snow towards purple).
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 0.84 // rises to 0.95 as the tree lights come on
        onReady?.()
      }}
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
      tabIndex={-1}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(quality.dpr[0], d * 0.75))}
        onIncline={() => setDpr((d) => Math.min(quality.dpr[1], d * 1.15))}
        flipflops={3}
        onFallback={() => setDpr(quality.dpr[0])}
      />
      <SceneContents {...props} />
    </Canvas>
  )
}

export default memo(ChristmasScene)
