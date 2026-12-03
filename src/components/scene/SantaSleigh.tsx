import { Line } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { memo, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { configurePoseCamera, getFlightNdc, getLayoutMode, getMainCameraPose, ndcToWorld, SLEIGH_SCREEN_SHARE, type LayoutMode } from './cameraPoses'
import { useOpening } from './opening'
import { SparkleTrail } from './MagicParticles'
import { getGlowTexture, useDisposable, useSceneTime } from './shared'

/* ───────────────────────── Palette ───────────────────────── */

const C = {
  sleighRed: '#b3121f',
  santaRed: '#c41a2b',
  fur: '#f7f4ee',
  skin: '#f0c4a4',
  gold: '#e2b45a',
  belt: '#1a1414',
  sack: '#6e3b28',
  deer: '#7a4b2c',
  deerLight: '#c9a27a',
  antler: '#dcc7a3',
  hoof: '#2a1d14',
}

/* ───────────────────────── Helpers ───────────────────────── */

const UP = new THREE.Vector3(0, 1, 0)
type V3 = [number, number, number]

/** A rounded cylinder spanning two points — used for limbs, struts and antlers. */
function Limb({ from, to, radius, color, roughness = 0.6 }: { from: V3; to: V3; radius: number; color: string; roughness?: number }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const dir = b.clone().sub(a)
    const length = dir.length()
    return {
      position: a.clone().add(b).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
      length,
    }
  }, [from, to])
  return (
    <mesh position={position} quaternion={quaternion}>
      <capsuleGeometry args={[radius, Math.max(0.001, length - radius * 2), 4, 8]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  )
}

function Tube({ points, radius, color, metal = false }: { points: V3[]; radius: number; color: string; metal?: boolean }) {
  const geometry = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 40, radius, 8, false), [points, radius])
  useDisposable(geometry)
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} metalness={metal ? 0.9 : 0.1} roughness={metal ? 0.25 : 0.6} envMapIntensity={metal ? 1.4 : 0.5} />
    </mesh>
  )
}

/* ───────────────────────── Sleigh ───────────────────────── */

function createSleighBody() {
  const s = new THREE.Shape()
  s.moveTo(-1.0, 0.15)
  s.lineTo(0.55, 0.15)
  s.quadraticCurveTo(1.0, 0.15, 1.05, 0.55)
  s.quadraticCurveTo(1.1, 0.98, 0.86, 0.97)
  s.quadraticCurveTo(0.7, 0.94, 0.76, 0.79)
  s.quadraticCurveTo(0.7, 0.62, 0.45, 0.62)
  s.lineTo(-0.45, 0.62)
  s.quadraticCurveTo(-0.62, 0.62, -0.66, 0.9)
  s.lineTo(-0.76, 1.3)
  s.quadraticCurveTo(-0.82, 1.52, -1.02, 1.44)
  s.quadraticCurveTo(-1.14, 1.36, -1.09, 1.1)
  s.lineTo(-1.0, 0.15)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14 })
  g.translate(0, 0, -0.45)
  return g
}

const RUNNER: V3[] = [
  [-1.15, 0.02, 0],
  [0.55, 0.0, 0],
  [1.15, 0.12, 0],
  [1.32, 0.42, 0],
  [1.18, 0.64, 0],
  [1.02, 0.52, 0],
]

function Sleigh() {
  const body = useMemo(createSleighBody, [])
  useDisposable(body)
  const runnerL = useMemo(() => RUNNER.map(([x, y]) => [x, y, 0.42] as V3), [])
  const runnerR = useMemo(() => RUNNER.map(([x, y]) => [x, y, -0.42] as V3), [])

  return (
    <group>
      <mesh geometry={body}>
        <meshStandardMaterial color={C.sleighRed} roughness={0.32} metalness={0.15} envMapIntensity={1.1} />
      </mesh>
      {/* Gold side stripes */}
      {[0.51, -0.51].map((z) => (
        <mesh key={z} position={[0.0, 0.38, z]}>
          <boxGeometry args={[1.55, 0.06, 0.02]} />
          <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.25} envMapIntensity={1.4} />
        </mesh>
      ))}
      <Tube points={runnerL} radius={0.035} color={C.gold} metal />
      <Tube points={runnerR} radius={0.035} color={C.gold} metal />
      {[-0.7, 0.0, 0.5].flatMap((x) =>
        [0.42, -0.42].map((z) => <Limb key={`${x}${z}`} from={[x, 0.01, z]} to={[x, 0.2, z * 0.95]} radius={0.025} color={C.gold} roughness={0.3} />),
      )}
    </group>
  )
}

/* ───────────────────────── Santa ───────────────────────── */

function Santa() {
  return (
    <group position={[-0.22, 0, 0]}>
      {/* Coat */}
      <mesh position={[0, 0.98, 0]} scale={[1, 1.1, 1]}>
        <sphereGeometry args={[0.42, 24, 18]} />
        <meshStandardMaterial color={C.santaRed} roughness={0.75} />
      </mesh>
      {/* Fur trim down the front */}
      <mesh position={[0.36, 0.95, 0]} scale={[0.35, 1, 0.5]}>
        <sphereGeometry args={[0.2, 12, 10]} />
        <meshStandardMaterial color={C.fur} roughness={1} />
      </mesh>
      {/* Belt + buckle */}
      <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.41, 0.045, 8, 32]} />
        <meshStandardMaterial color={C.belt} roughness={0.4} />
      </mesh>
      <mesh position={[0.44, 0.9, 0]}>
        <boxGeometry args={[0.04, 0.11, 0.14]} />
        <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.25} />
      </mesh>
      {/* One hand on the reins, the other waving */}
      <WavingArm />
      {[-0.32].map((z) => (
        <group key={z}>
          <Limb from={[0.0, 1.22, z]} to={[0.42, 1.02, z * 0.75]} radius={0.085} color={C.santaRed} roughness={0.75} />
          <mesh position={[0.45, 1.01, z * 0.73]} rotation={[0, 0, Math.PI / 2.4]}>
            <torusGeometry args={[0.07, 0.035, 6, 14]} />
            <meshStandardMaterial color={C.fur} roughness={1} />
          </mesh>
          <mesh position={[0.52, 1.0, z * 0.72]}>
            <sphereGeometry args={[0.07, 12, 10]} />
            <meshStandardMaterial color={C.belt} roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* Head */}
      <mesh position={[0.02, 1.55, 0]}>
        <sphereGeometry args={[0.2, 20, 16]} />
        <meshStandardMaterial color={C.skin} roughness={0.7} />
      </mesh>
      {/* Beard & moustache */}
      <mesh position={[0.1, 1.42, 0]} scale={[0.75, 1.15, 1.05]}>
        <sphereGeometry args={[0.21, 18, 14]} />
        <meshStandardMaterial color={C.fur} roughness={1} />
      </mesh>
      {[0.07, -0.07].map((z) => (
        <mesh key={z} position={[0.2, 1.5, z]} scale={[0.7, 0.55, 1.2]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshStandardMaterial color={C.fur} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0.22, 1.56, 0]}>
        <sphereGeometry args={[0.035, 10, 8]} />
        <meshStandardMaterial color="#e39a86" roughness={0.6} />
      </mesh>
      {[0.07, -0.07].map((z) => (
        <mesh key={z} position={[0.18, 1.62, z]}>
          <sphereGeometry args={[0.018, 8, 6]} />
          <meshBasicMaterial color="#1a1212" />
        </mesh>
      ))}
      {/* Hat, tipped back */}
      <group position={[-0.02, 1.7, 0]} rotation={[0, 0, 0.55]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.19, 0.055, 10, 24]} />
          <meshStandardMaterial color={C.fur} roughness={1} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <coneGeometry args={[0.19, 0.46, 18]} />
          <meshStandardMaterial color={C.santaRed} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.48, 0]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshStandardMaterial color={C.fur} roughness={1} />
        </mesh>
      </group>
      {/* Sack of presents */}
      <mesh position={[-0.62, 1.05, 0]} scale={[0.95, 0.95, 1]}>
        <sphereGeometry args={[0.42, 20, 16]} />
        <meshStandardMaterial color={C.sack} roughness={0.9} />
      </mesh>
      <mesh position={[-0.66, 1.46, 0.1]} rotation={[0.2, 0.4, 0.1]}>
        <boxGeometry args={[0.22, 0.22, 0.22]} />
        <meshStandardMaterial color="#1f5a43" roughness={0.5} />
      </mesh>
      <mesh position={[-0.5, 1.42, -0.12]} rotation={[-0.2, 0.2, -0.25]}>
        <boxGeometry args={[0.2, 0.18, 0.2]} />
        <meshStandardMaterial color={C.gold} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  )
}

/** Santa's raised arm, waving in bursts: a few cheerful waves, then a rest with the hand still up. */
function WavingArm() {
  const time = useSceneTime()
  const arm = useRef<THREE.Group>(null)
  const hand = useRef<THREE.Group>(null)
  useFrame(() => {
    const t = time.current
    // Waves for about half of every 5 s, easing in and out.
    const burst = THREE.MathUtils.smoothstep(Math.sin((t * Math.PI * 2) / 5), -0.2, 0.4)
    if (arm.current) arm.current.rotation.z = -0.15 + Math.sin(t * 8) * 0.32 * burst
    if (hand.current) hand.current.rotation.z = Math.sin(t * 8 - 0.8) * 0.35 * burst
  })
  return (
    <group ref={arm} position={[0.02, 1.24, 0.3]}>
      <Limb from={[0, 0, 0]} to={[0.12, 0.4, 0.1]} radius={0.085} color={C.santaRed} roughness={0.75} />
      <group ref={hand} position={[0.12, 0.4, 0.1]}>
        <Limb from={[0, 0, 0]} to={[0.04, 0.3, 0.04]} radius={0.075} color={C.santaRed} roughness={0.75} />
        <mesh position={[0.04, 0.32, 0.04]}>
          <torusGeometry args={[0.075, 0.035, 6, 14]} />
          <meshStandardMaterial color={C.fur} roughness={1} />
        </mesh>
        {/* Mitten with a thumb */}
        <mesh position={[0.05, 0.43, 0.04]} scale={[0.75, 1.1, 0.6]}>
          <sphereGeometry args={[0.085, 12, 10]} />
          <meshStandardMaterial color={C.belt} roughness={0.6} />
        </mesh>
        <mesh position={[0.12, 0.4, 0.04]} scale={[0.5, 0.7, 0.5]}>
          <sphereGeometry args={[0.06, 8, 6]} />
          <meshStandardMaterial color={C.belt} roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────────── Reindeer ───────────────────────── */

const ANTLER_MAIN: V3[] = [
  [0.48, 1.3, 0.06],
  [0.44, 1.48, 0.15],
  [0.36, 1.62, 0.2],
  [0.24, 1.7, 0.18],
]
const ANTLER_TINE: V3[] = [
  [0.43, 1.5, 0.15],
  [0.52, 1.6, 0.2],
  [0.56, 1.68, 0.22],
]
const mirror = (pts: V3[]): V3[] => pts.map(([x, y, z]) => [x, y, -z])

/** Leg pivots: front legs tuck forward, back legs stretch out, as in a flying leap. */
const LEGS: { hip: V3; front: boolean }[] = [
  { hip: [0.27, 0.68, 0.1], front: true },
  { hip: [0.27, 0.68, -0.1], front: true },
  { hip: [-0.27, 0.68, 0.1], front: false },
  { hip: [-0.27, 0.68, -0.1], front: false },
]

function Reindeer({ phase }: { phase: number }) {
  const time = useSceneTime()
  const legs = useRef<(THREE.Group | null)[]>([])
  const head = useRef<THREE.Group>(null)

  useFrame(() => {
    const t = time.current * 6.5 + phase
    legs.current.forEach((leg, i) => {
      if (!leg) return
      const { front } = LEGS[i]
      const offset = i % 2 === 0 ? 0 : 0.35
      leg.rotation.z = front ? 0.9 + Math.sin(t + offset) * 0.45 : -0.75 + Math.sin(t + Math.PI + offset) * 0.4
    })
    if (head.current) head.current.rotation.z = Math.sin(t * 0.5) * 0.06
  })

  const antlerL = ANTLER_MAIN
  const antlerR = useMemo(() => mirror(ANTLER_MAIN), [])
  const tineL = ANTLER_TINE
  const tineR = useMemo(() => mirror(ANTLER_TINE), [])

  return (
    <group>
      {/* Body */}
      <mesh position={[0, 0.78, 0]} rotation={[0, 0, Math.PI / 2 - 0.08]}>
        <capsuleGeometry args={[0.19, 0.5, 6, 14]} />
        <meshStandardMaterial color={C.deer} roughness={0.85} />
      </mesh>
      <mesh position={[0.24, 0.72, 0]} scale={[1, 1, 0.9]}>
        <sphereGeometry args={[0.16, 14, 12]} />
        <meshStandardMaterial color={C.deerLight} roughness={0.9} />
      </mesh>
      {/* Tail */}
      <mesh position={[-0.46, 0.88, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color={C.fur} roughness={1} />
      </mesh>
      {/* Neck, collar and bells */}
      <Limb from={[0.3, 0.86, 0]} to={[0.46, 1.16, 0]} radius={0.085} color={C.deer} roughness={0.85} />
      <mesh position={[0.34, 0.93, 0]} rotation={[Math.PI / 2, 0.45, 0]}>
        <torusGeometry args={[0.1, 0.028, 8, 18]} />
        <meshStandardMaterial color="#9e1b2a" roughness={0.5} />
      </mesh>
      {[0.06, -0.06, 0].map((z, i) => (
        <mesh key={i} position={[0.42, 0.86 + (i === 2 ? -0.03 : 0), z]}>
          <sphereGeometry args={[0.032, 10, 8]} />
          <meshStandardMaterial color={C.gold} metalness={0.95} roughness={0.2} envMapIntensity={1.6} />
        </mesh>
      ))}
      {/* Head */}
      <group ref={head} position={[0.48, 1.2, 0]}>
        <group position={[-0.48, -1.2, 0]}>
          <mesh position={[0.57, 1.22, 0]} rotation={[0, 0, -1.25]}>
            <capsuleGeometry args={[0.085, 0.16, 6, 12]} />
            <meshStandardMaterial color={C.deer} roughness={0.85} />
          </mesh>
          <mesh position={[0.68, 1.18, 0]}>
            <sphereGeometry args={[0.035, 10, 8]} />
            <meshStandardMaterial color="#2b1a12" roughness={0.4} />
          </mesh>
          {[0.075, -0.075].map((z) => (
            <mesh key={z} position={[0.47, 1.31, z]} rotation={[z > 0 ? 0.9 : -0.9, 0, 0.3]}>
              <coneGeometry args={[0.035, 0.12, 6]} />
              <meshStandardMaterial color={C.deer} roughness={0.85} />
            </mesh>
          ))}
          {[0.06, -0.06].map((z) => (
            <mesh key={z} position={[0.58, 1.27, z]}>
              <sphereGeometry args={[0.015, 6, 6]} />
              <meshBasicMaterial color="#120c08" />
            </mesh>
          ))}
          <Tube points={antlerL} radius={0.018} color={C.antler} />
          <Tube points={antlerR} radius={0.018} color={C.antler} />
          <Tube points={tineL} radius={0.014} color={C.antler} />
          <Tube points={tineR} radius={0.014} color={C.antler} />
        </group>
      </group>
      {/* Legs */}
      {LEGS.map(({ hip }, i) => (
        <group
          key={i}
          position={hip}
          ref={(g) => {
            legs.current[i] = g
          }}
        >
          <Limb from={[0, 0, 0]} to={[0.02, -0.3, 0]} radius={0.045} color={C.deer} roughness={0.85} />
          <Limb from={[0.02, -0.3, 0]} to={[-0.02, -0.55, 0]} radius={0.03} color={C.deer} roughness={0.85} />
          <mesh position={[-0.02, -0.58, 0]}>
            <cylinderGeometry args={[0.035, 0.04, 0.05, 8]} />
            <meshStandardMaterial color={C.hoof} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ───────────────────────── Team ───────────────────────── */

const TEAM: { pos: V3; phase: number }[] = [
  { pos: [2.05, 0.22, 0.36], phase: 0 },
  { pos: [2.1, 0.2, -0.36], phase: 1.1 },
  { pos: [3.3, 0.32, 0.36], phase: 2.2 },
  { pos: [3.35, 0.3, -0.36], phase: 3.0 },
]

function TeamMember({ pos, phase }: { pos: V3; phase: number }) {
  const time = useSceneTime()
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.position.y = pos[1] + Math.sin(time.current * 3.2 + phase) * 0.05
  })
  return (
    <group ref={ref} position={pos}>
      <Reindeer phase={phase} />
    </group>
  )
}

function Reins() {
  const reins = useMemo(() => {
    const lines: V3[][] = []
    for (const z of [0.36, -0.36]) {
      // Santa's hands → first pair → second pair
      lines.push([[0.3, 1.0, z * 0.7], [1.2, 1.05, z], [2.05 + 0.34, 0.22 + 0.93, z]])
      lines.push([[2.05 + 0.34, 0.22 + 0.93, z], [3.3 + 0.34, 0.32 + 0.93, z]])
      // Traces from the sleigh front to the first pair's harness
      lines.push([[1.15, 0.45, z], [2.05 + 0.1, 0.22 + 0.82, z]])
    }
    return lines
  }, [])
  return (
    <group>
      {reins.map((pts, i) => (
        <Line key={i} points={pts} color={C.gold} lineWidth={1.2} transparent opacity={0.85} />
      ))}
    </group>
  )
}

/** The full sleigh model, built along +X and centred on its own origin. */
function SleighModel() {
  return (
    <group position={[-1.1, -0.7, 0]}>
      <Sleigh />
      <Santa />
      {TEAM.map((m, i) => (
        <TeamMember key={i} {...m} />
      ))}
      <Reins />
    </group>
  )
}

/* ───────────────────────── Flight ───────────────────────── */

/** Periodic passes once the opening is over. */
const FLIGHT = {
  duration: 15, // seconds on screen
  gap: 7, // seconds between passes
}

/**
 * The arrival flight after the visitor presses the button, as points in the
 * CURRENT camera's normalised screen space (x, y) plus distance from the camera (z).
 * Santa starts as a distant golden glint, curves round towards the camera, swoops
 * close past it (big on screen, in front of the tree) and flies off to the right.
 * Each layout keeps him clear of the teaser line at the top of the screen.
 */
const ARRIVAL: Record<LayoutMode, [number, number, number][]> = {
  wide: [
    [0.34, 0.3, 160],
    [0.0, 0.34, 115],
    [-0.42, 0.24, 72],
    [-0.4, 0.02, 40],
    [-0.02, -0.12, 22],
    [0.62, -0.02, 19],
    [1.7, 0.18, 21],
  ],
  square: [
    [0.34, 0.24, 160],
    [0.0, 0.3, 115],
    [-0.44, 0.18, 72],
    [-0.42, -0.02, 40],
    [-0.02, -0.14, 22],
    [0.66, -0.04, 19],
    [1.8, 0.14, 21],
  ],
  tall: [
    [0.3, 0.24, 160],
    [0.02, 0.3, 115],
    [-0.4, 0.16, 72],
    [-0.36, -0.02, 40],
    [0.0, -0.12, 22],
    [0.75, -0.04, 19],
    [2.3, 0.12, 21],
  ],
}

/** On-screen width (share of the screen) of the sleigh at its closest point, about 20 units away. */
const CLOSE_SHARE: Record<LayoutMode, number> = { wide: 0.4, square: 0.5, tall: 0.78 }
const CLOSE_DIST = 20
const SLEIGH_LIGHT = 22

const arrivalCurves = new Map<LayoutMode, THREE.CatmullRomCurve3>()
function getArrivalCurve(mode: LayoutMode) {
  let curve = arrivalCurves.get(mode)
  if (!curve) {
    curve = new THREE.CatmullRomCurve3(ARRIVAL[mode].map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
    arrivalCurves.set(mode, curve)
  }
  return curve
}

export const SantaSleigh = memo(function SantaSleigh({ trailCount }: { trailCount: number }) {
  const time = useSceneTime()
  const opening = useOpening()
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const outer = useRef<THREE.Group>(null)
  const model = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const emitter = useRef(new THREE.Vector3())
  const emitting = useRef(false)
  const glow = getGlowTexture()

  const refCam = useMemo(() => new THREE.PerspectiveCamera(), [])
  const tmp = useMemo(
    () => ({ ndc: new THREE.Vector2(), a: new THREE.Vector3(), b: new THREE.Vector3(), p: new THREE.Vector3(), tail: new THREE.Vector3(-2.2, -0.3, 0) }),
    [],
  )

  useFrame(() => {
    const t = time.current
    const g = outer.current
    if (!g || !model.current) return
    const o = opening.current
    // Toggle the model, but keep the light in the scene (just dimmed): changing the number of
    // lights makes three.js recompile every lit material, which froze the frame on each pass.
    const show = (on: boolean) => {
      if (body.current) body.current.visible = on
      if (light.current) light.current.intensity = on ? SLEIGH_LIGHT : 0
    }

    const aspect = size.width / Math.max(1, size.height)
    const mode = getLayoutMode(size.width, size.height)
    const visibleWidthAt = (dist: number, fov: number) => 2 * dist * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect

    let dist: number
    let scale: number
    let dir: number

    if (o.flight >= 0) {
      // ── Arrival: path in the live camera's screen space, so he stays in frame while the camera glides.
      const u = o.flight
      const curve = getArrivalCurve(mode)
      camera.updateMatrixWorld()
      curve.getPoint(u, tmp.p)
      dist = tmp.p.z
      ndcToWorld(camera, tmp.p.x, tmp.p.y, dist, tmp.a)
      curve.getPoint(Math.min(1, u + 0.01), tmp.p)
      ndcToWorld(camera, tmp.p.x, tmp.p.y, tmp.p.z, tmp.b)
      if (u + 0.01 > 1) tmp.b.add(tmp.b.clone().sub(tmp.a)) // keep heading past the end
      // A fixed size in the world, so true perspective makes him grow from a glint to a close-up.
      scale = (visibleWidthAt(CLOSE_DIST, camera.fov) * CLOSE_SHARE[mode]) / 5.6
      dir = 1
      show(true)
      emitting.current = u > 0.015 && u < 0.985
    } else if (o.mode === 'idle') {
      // ── Periodic passes across the finished scene.
      configurePoseCamera(refCam, mode, aspect)
      const pose = getMainCameraPose(mode)
      const elapsed = t - (o.idleSince + FLIGHT.gap)
      const cycle = FLIGHT.duration + FLIGHT.gap
      const n = Math.floor(elapsed / cycle)
      const u = (elapsed - n * cycle) / FLIGHT.duration
      const flying = elapsed >= 0 && u <= 1
      show(flying)
      emitting.current = flying && u > 0.02 && u < 0.98
      if (!flying) return

      dir = n % 2 === 0 ? -1 : 1 // the arrival went left → right, so the first pass returns
      const lane = n % 3 === 1 ? 1 : 0
      // Approaches slightly during the pass, revealing a hint of three-quarter view.
      const distAt = (v: number) => THREE.MathUtils.lerp(58, 46, v)
      dist = distAt(u)
      const u2 = Math.min(1.01, u + 0.01)
      getFlightNdc(mode, u, dir, lane, tmp.ndc)
      ndcToWorld(refCam, tmp.ndc.x, tmp.ndc.y, dist, tmp.a)
      getFlightNdc(mode, u2, dir, lane, tmp.ndc)
      ndcToWorld(refCam, tmp.ndc.x, tmp.ndc.y, distAt(u2), tmp.b)
      scale = THREE.MathUtils.clamp((visibleWidthAt(dist, pose.fov) * SLEIGH_SCREEN_SHARE[mode]) / 5.6, 0.9, 2.2)
    } else {
      show(false)
      emitting.current = false
      return
    }

    // Gentle bobbing on top of the path.
    tmp.a.y += Math.sin(t * 2.1) * 0.35 * Math.min(1, scale)
    tmp.b.y += Math.sin((t + 0.05) * 2.1) * 0.35 * Math.min(1, scale)

    g.position.copy(tmp.a)
    g.lookAt(tmp.b)
    g.rotateZ(Math.sin(t * 1.6) * 0.05 * dir) // subtle bank
    g.rotateX(Math.sin(t * 2.1 + 1) * 0.03)
    g.scale.setScalar(scale)

    // Sparkles stream from behind the sleigh.
    g.updateMatrixWorld()
    model.current.localToWorld(emitter.current.copy(tmp.tail))
  })

  return (
    <>
      <group ref={outer}>
        {/* Model is built along +X; turn it so +X faces the travel direction (+Z after lookAt). */}
        <group ref={model} rotation={[0, -Math.PI / 2, 0]}>
          <group ref={body} visible={false}>
          <SleighModel />
          <sprite position={[0.3, 0.4, 0]} scale={[9, 5, 1]}>
            <spriteMaterial map={glow} color="#ffcf8a" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          {/* Unfogged glint so he reads as a point of gold while still far away. */}
          <sprite position={[0.3, 0.6, 0]} scale={[3.2, 3.2, 1]}>
            <spriteMaterial map={glow} color="#ffd590" transparent opacity={0.5} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
          </sprite>
          </group>
          <pointLight ref={light} position={[0.8, 2.2, 1.6]} color="#ffd9a8" intensity={0} distance={10} decay={2} />
        </group>
      </group>
      <SparkleTrail emitter={emitter} emitting={emitting} count={trailCount} />
    </>
  )
})
