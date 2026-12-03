import { useFrame, useThree } from '@react-three/fiber'
import { memo, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useOpening } from './opening'
import { getGlowTexture, mulberry32, STAR_POSITION, TREE, useDisposable, useSceneTime } from './shared'

const UP = new THREE.Vector3(0, 1, 0)

/* ───────────────────────── Foliage ───────────────────────── */

/** A single fir bough: a flattened, slightly drooping fan of needles. */
function createBoughGeometry() {
  const g = new THREE.ConeGeometry(0.34, 1, 7, 4, false)
  g.translate(0, 0.5, 0) // base at origin, tip at +Y
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    pos.setZ(i, pos.getZ(i) * 0.42) // flatten into a fan
    pos.setX(i, pos.getX(i) + y * y * 0.12) // gentle curl so boughs droop
  }
  g.computeVertexNormals()
  return g
}

function Foliage({ count }: { count: number }) {
  const { geometry, material, matrices, colors, snowMatrices } = useMemo(() => {
    const rand = mulberry32(42)
    const geometry = createBoughGeometry()
    const material = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02, envMapIntensity: 0.35 })
    const palette = ['#1d5a3b', '#236845', '#174b31', '#2c7550', '#1a5235'].map((c) => new THREE.Color(c))
    const matrices: THREE.Matrix4[] = []
    const colors: THREE.Color[] = []
    const snowMatrices: THREE.Matrix4[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    const q = new THREE.Quaternion()
    const dir = new THREE.Vector3()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()

    for (let i = 0; i < count; i++) {
      // Denser near the bottom where the tree is widest.
      const h = Math.pow(i / count, 0.85) * 0.97
      const y = TREE.baseY + h * TREE.height
      const r = TREE.radiusAt(h)
      const angle = i * golden + (rand() - 0.5) * 0.3
      const droop = 0.28 + rand() * 0.35 - h * 0.15
      dir.set(Math.cos(angle) * Math.cos(droop), -Math.sin(droop) + h * 0.35, Math.sin(angle) * Math.cos(droop)).normalize()
      q.setFromUnitVectors(UP, dir)
      // Roll each bough a little so the fans don't all face the same way.
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, (rand() - 0.5) * 0.8))
      const length = r * (0.92 + rand() * 0.28) + 0.15
      const thick = 0.75 + (1 - h) * 0.75 + rand() * 0.25
      p.set(Math.cos(angle) * r * 0.08, y + rand() * 0.15, Math.sin(angle) * r * 0.08)
      s.set(thick, length, thick)
      matrices.push(new THREE.Matrix4().compose(p, q, s))
      const c = palette[Math.floor(rand() * palette.length)].clone()
      c.offsetHSL(0, 0, (rand() - 0.5) * 0.04 + (h - 0.5) * 0.05)
      colors.push(c)

      // A dusting of snow on some outer bough tips.
      if (rand() < 0.14 && h < 0.85) {
        const tip = p.clone().add(dir.clone().multiplyScalar(length * 0.78))
        tip.y += 0.04
        const ss = (0.07 + rand() * 0.06) * (0.6 + 0.6 * (1 - h))
        snowMatrices.push(new THREE.Matrix4().compose(tip, new THREE.Quaternion(), new THREE.Vector3(ss * 1.4, ss * 0.45, ss * 1.4)))
      }
    }
    return { geometry, material, matrices, colors, snowMatrices }
  }, [count])
  useDisposable(geometry, material)

  return (
    <group>
      {/* Dark inner core hides any gaps between boughs */}
      <mesh position={[0, TREE.baseY + TREE.height * 0.47, 0]}>
        <coneGeometry args={[TREE.baseRadius * 0.82, TREE.height * 0.98, 24, 1]} />
        <meshStandardMaterial color="#0d2a1c" roughness={1} envMapIntensity={0.1} />
      </mesh>
      <instancedMesh
        args={[geometry, material, matrices.length]}
        ref={(mesh) => {
          if (!mesh) return
          matrices.forEach((m, i) => {
            mesh.setMatrixAt(i, m)
            mesh.setColorAt(i, colors[i])
          })
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      />
      <instancedMesh
        args={[undefined, undefined, snowMatrices.length]}
        ref={(mesh) => {
          if (!mesh) return
          snowMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <sphereGeometry args={[1, 10, 6]} />
        <meshStandardMaterial color="#dfe8f6" roughness={0.95} envMapIntensity={0.2} />
      </instancedMesh>
    </group>
  )
}

/* ───────────────────────── Ornaments ───────────────────────── */

function Ornaments() {
  const opening = useOpening()
  const ballMaterial = useRef<THREE.MeshStandardMaterial>(null)
  const capMaterial = useRef<THREE.MeshStandardMaterial>(null)
  // Ornaments catch more light (and glow warmer) as the tree lights come on.
  useFrame(() => {
    const lit = opening.current.lit
    if (ballMaterial.current) {
      ballMaterial.current.envMapIntensity = 0.35 + lit * 1.25
      ballMaterial.current.emissiveIntensity = lit * 0.18
    }
    if (capMaterial.current) capMaterial.current.envMapIntensity = 0.3 + lit * 0.9
  })
  const data = useMemo(() => {
    const rand = mulberry32(1225)
    const colors = ['#b3202f', '#d4a344', '#e9d9b8', '#8c1626', '#c7913a', '#3d6e8c', '#b3202f', '#d4a344'].map((c) => new THREE.Color(c))
    const balls: { m: THREE.Matrix4; cap: THREE.Matrix4; color: THREE.Color }[] = []
    const count = 78
    for (let i = 0; i < count; i++) {
      const h = 0.04 + Math.pow(rand(), 1.15) * 0.86
      const angle = i * 2.399 + rand() * 0.6
      const r = TREE.radiusAt(h) * 0.93 + 0.06
      const y = TREE.baseY + h * TREE.height - 0.18
      const size = (0.13 + rand() * 0.07) * (1.1 - h * 0.45)
      const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)
      const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion(), new THREE.Vector3(size, size, size))
      const cap = new THREE.Matrix4().compose(pos.clone().setY(y + size * 0.98), new THREE.Quaternion(), new THREE.Vector3(size * 0.32, size * 0.25, size * 0.32))
      balls.push({ m, cap, color: colors[i % colors.length] })
    }
    return balls
  }, [])

  return (
    <group>
      <instancedMesh
        args={[undefined, undefined, data.length]}
        ref={(mesh) => {
          if (!mesh) return
          data.forEach((d, i) => {
            mesh.setMatrixAt(i, d.m)
            mesh.setColorAt(i, d.color)
          })
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial ref={ballMaterial} roughness={0.18} metalness={0.65} envMapIntensity={1.6} emissive="#ff9b3d" emissiveIntensity={0} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, data.length]}
        ref={(mesh) => {
          if (!mesh) return
          data.forEach((d, i) => mesh.setMatrixAt(i, d.cap))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial ref={capMaterial} color="#d8b46a" roughness={0.3} metalness={0.9} envMapIntensity={1.2} />
      </instancedMesh>
    </group>
  )
}

/* ───────────────────────── Garland & fairy lights ───────────────────────── */

function spiral(turns: number, phase: number, inset = 0) {
  const pts: THREE.Vector3[] = []
  const steps = 220
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const h = 0.03 + t * 0.9
    const r = TREE.radiusAt(h) * 0.98 + 0.12 - inset
    const a = phase + t * turns * Math.PI * 2
    // Garland sags slightly between "hooks".
    const sag = Math.abs(Math.sin(t * turns * Math.PI * 4)) * 0.12
    pts.push(new THREE.Vector3(Math.cos(a) * r, TREE.baseY + h * TREE.height - 0.25 - sag, Math.sin(a) * r))
  }
  return new THREE.CatmullRomCurve3(pts)
}

function Garland() {
  const geometry = useMemo(() => new THREE.TubeGeometry(spiral(4.2, 1.2), 600, 0.035, 6, false), [])
  useDisposable(geometry)
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#e3c27e" metalness={0.85} roughness={0.32} envMapIntensity={1.3} />
    </mesh>
  )
}

/** Lights switch on in order along the spiral, bottom to top, as `lit` goes 0 → 1. */
const LIT_SCALE = 1.12 // overshoot so the last bulbs finish their switch-on flare
const BULB_OFF = new THREE.Color('#3b3122')
const BULB_ON = new THREE.Color('#fff1cf')

function FairyLights({ celebrate }: { celebrate: boolean }) {
  const time = useSceneTime()
  const opening = useOpening()
  const bulbMesh = useRef<THREE.InstancedMesh>(null)
  const lastLit = useRef(-1)
  const tmpColor = useMemo(() => new THREE.Color(), [])
  const dpr = useThree((s) => s.viewport.dpr)
  const { geometry, material, positions } = useMemo(() => {
    const rand = mulberry32(2026)
    const curve = spiral(5.2, 0, -0.02)
    const count = 150
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const phases = new Float32Array(count * 2)
    const order = new Float32Array(count)
    const palette = ['#ffd38a', '#ffe3b0', '#ffc46b', '#ffd38a', '#ff8f6b', '#ffe9c7'].map((c) => new THREE.Color(c))
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt((i + 0.5) / count)
      positions.set([p.x, p.y, p.z], i * 3)
      const c = palette[Math.floor(rand() * palette.length)]
      colors.set([c.r, c.g, c.b], i * 3)
      phases.set([rand() * Math.PI * 2, 0.6 + rand() * 1.6], i * 2)
      order[i] = i / count
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 2))
    geometry.setAttribute('aOrder', new THREE.BufferAttribute(order, 1))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uBoost: { value: 1 },
        uLit: { value: 0 },
        uMap: { value: getGlowTexture() },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aPhase;
        attribute float aOrder;
        uniform float uTime; uniform float uPixelRatio; uniform float uBoost; uniform float uLit;
        varying vec3 vColor; varying float vI;
        void main() {
          // Switch-on: each bulb fades up in turn with a soft warm swell (no hard flash).
          float since = uLit - aOrder;
          float on = smoothstep(0.0, 0.03, since);
          float swell = on * (1.0 - smoothstep(0.0, 0.1, since));
          // Slow, smooth breathing — never a hard blink (no flashing).
          float tw = 0.55 + 0.45 * sin(uTime * aPhase.y + aPhase.x);
          vI = (tw * uBoost + swell * 0.8) * on;
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (30.0 + 22.0 * tw + 26.0 * swell) * on * uPixelRatio * (12.0 / -mv.z) * mix(1.0, 1.25, uBoost - 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor; varying float vI;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          float core = smoothstep(0.16, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vColor * (0.6 + core * 1.4), a * (0.35 + 0.65 * vI));
        }
      `,
    })
    return { geometry, material, positions }
  }, [])
  useDisposable(geometry, material)

  const bulbs = useMemo(() => {
    const m: THREE.Matrix4[] = []
    for (let i = 0; i < positions.length; i += 3) {
      m.push(new THREE.Matrix4().makeTranslation(positions[i], positions[i + 1], positions[i + 2]))
    }
    return m
  }, [positions])

  useFrame((_, delta) => {
    const u = material.uniforms
    u.uTime.value = time.current
    u.uPixelRatio.value = dpr
    u.uBoost.value = THREE.MathUtils.damp(u.uBoost.value, celebrate ? 1.5 : 1, 2, delta)
    const lit = opening.current.lit * LIT_SCALE
    u.uLit.value = lit

    // Bulb glass: dark until its light switches on.
    const mesh = bulbMesh.current
    if (mesh && Math.abs(lit - lastLit.current) > 1e-4) {
      lastLit.current = lit
      const n = bulbs.length
      for (let i = 0; i < n; i++) {
        const on = THREE.MathUtils.smoothstep(lit - i / n, 0, 0.03)
        mesh.setColorAt(i, tmpColor.copy(BULB_OFF).lerp(BULB_ON, on))
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh
        args={[undefined, undefined, bulbs.length]}
        ref={(mesh) => {
          bulbMesh.current = mesh
          if (!mesh) return
          bulbs.forEach((b, i) => {
            mesh.setMatrixAt(i, b)
            mesh.setColorAt(i, BULB_OFF)
          })
          lastLit.current = -1
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <sphereGeometry args={[0.045, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  )
}

/* ───────────────────────── Star ───────────────────────── */

function createStarGeometry() {
  const shape = new THREE.Shape()
  const spikes = 5
  const outer = 0.55
  const inner = 0.24
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 })
  g.center()
  return g
}

function TreeStar({ celebrate }: { celebrate: boolean }) {
  const time = useSceneTime()
  const opening = useOpening()
  const group = useRef<THREE.Group>(null)
  const halo = useRef<THREE.Sprite>(null)
  const outerHalo = useRef<THREE.Sprite>(null)
  const flare = useRef<THREE.Sprite>(null)
  const light = useRef<THREE.PointLight>(null)
  const starMaterial = useRef<THREE.MeshStandardMaterial>(null)
  const geometry = useMemo(createStarGeometry, [])
  useDisposable(geometry)
  const glow = getGlowTexture()

  useFrame(() => {
    const t = time.current
    if (group.current) group.current.rotation.y = Math.sin(t * 0.4) * 0.35
    const { lit, burstAt } = opening.current
    // The star ignites as the last lights reach the top.
    const ignite = THREE.MathUtils.smoothstep(lit, 0.9, 1)
    const since = burstAt >= 0 ? t - burstAt : Infinity
    const bloom = since < 4 ? Math.exp(-since * 1.1) * Math.min(1, since * 6) : 0
    const pulse = 1 + Math.sin(t * 1.3) * 0.06 + (celebrate ? 0.25 : 0)
    if (halo.current) {
      halo.current.scale.setScalar(3.4 * pulse * (0.5 + 0.5 * ignite) + bloom * 2)
      ;(halo.current.material as THREE.SpriteMaterial).opacity = 0.85 * ignite
    }
    if (outerHalo.current) (outerHalo.current.material as THREE.SpriteMaterial).opacity = 0.22 * ignite + bloom * 0.25
    if (flare.current) {
      flare.current.visible = bloom > 0.01
      flare.current.scale.set(16 * bloom + 4, 1.2 + bloom, 1)
      ;(flare.current.material as THREE.SpriteMaterial).opacity = bloom * 0.6
    }
    if (starMaterial.current) starMaterial.current.emissiveIntensity = 0.12 + ignite * 1.23 + bloom * 0.8
    if (light.current) light.current.intensity = (celebrate ? 14 : 9) * pulse * ignite + bloom * 10
  })

  return (
    <group position={STAR_POSITION}>
      <group ref={group}>
        <mesh geometry={geometry}>
          <meshStandardMaterial ref={starMaterial} color="#ffd48a" emissive="#ff9a2e" emissiveIntensity={1.35} metalness={0.5} roughness={0.3} toneMapped={false} />
        </mesh>
      </group>
      <sprite ref={halo} scale={3.4}>
        <spriteMaterial map={glow} color="#ffcf73" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite ref={outerHalo} scale={9}>
        <spriteMaterial map={glow} color="#ff9e3d" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {/* Horizontal lens-flare streak when the star ignites. */}
      <sprite ref={flare} visible={false}>
        <spriteMaterial map={glow} color="#ffe2a8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight ref={light} color="#ffc56e" intensity={9} distance={9} decay={2} />
    </group>
  )
}

/* ───────────────────────── Base: trunk, snow, presents ───────────────────────── */

const PRESENTS: { pos: [number, number, number]; size: [number, number, number]; rot: number; box: string; ribbon: string }[] = [
  { pos: [1.55, 0, 1.25], size: [0.85, 0.7, 0.85], rot: 0.4, box: '#9e1b2a', ribbon: '#e6c06f' },
  { pos: [-1.35, 0, 1.45], size: [0.7, 0.55, 0.9], rot: -0.3, box: '#e8dcc2', ribbon: '#a51d2d' },
  { pos: [0.35, 0, 2.05], size: [0.55, 0.45, 0.55], rot: 0.9, box: '#1f5a43', ribbon: '#e6c06f' },
  { pos: [-0.55, 0, 2.2], size: [0.45, 0.62, 0.45], rot: 0.2, box: '#c99a45', ribbon: '#7b1420' },
  { pos: [2.25, 0, 0.1], size: [0.6, 0.5, 0.6], rot: -0.6, box: '#25456b', ribbon: '#ead7a8' },
  { pos: [-2.2, 0, 0.35], size: [0.75, 0.42, 0.6], rot: 0.5, box: '#7b1420', ribbon: '#e6c06f' },
]

function Present({ pos, size, rot, box, ribbon }: (typeof PRESENTS)[number]) {
  const [w, h, d] = size
  return (
    <group position={[pos[0], pos[1] + h / 2, pos[2]]} rotation={[0, rot, 0]}>
      <mesh>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={box} roughness={0.55} envMapIntensity={0.6} />
      </mesh>
      <mesh>
        <boxGeometry args={[w * 0.16, h + 0.01, d + 0.01]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.4} envMapIntensity={1} />
      </mesh>
      <mesh>
        <boxGeometry args={[w + 0.01, h + 0.01, d * 0.16]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.4} envMapIntensity={1} />
      </mesh>
      {/* Bow */}
      <mesh position={[-w * 0.1, h / 2 + 0.05, 0]} rotation={[0, 0, 0.6]} scale={[1, 0.6, 0.5]}>
        <torusGeometry args={[0.08, 0.025, 6, 14]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh position={[w * 0.1, h / 2 + 0.05, 0]} rotation={[0, 0, -0.6]} scale={[1, 0.6, 0.5]}>
        <torusGeometry args={[0.08, 0.025, 6, 14]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.4} />
      </mesh>
    </group>
  )
}

const DRIFT = { radius: 3.7, height: 0.42, y: -0.05 }
/** Height of the snow drift's surface at distance r from the trunk. */
const driftHeight = (r: number) => DRIFT.y + DRIFT.height * Math.sqrt(Math.max(0, 1 - (r / DRIFT.radius) ** 2))

function TreeBase() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.26, 0.36, 1.1, 10]} />
        <meshStandardMaterial color="#4a2e1c" roughness={0.95} />
      </mesh>
      {/* Snow drift hugging the trunk */}
      <mesh position={[0, DRIFT.y, 0]} scale={[DRIFT.radius, DRIFT.height, DRIFT.radius]}>
        <sphereGeometry args={[1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#eef3fb" roughness={0.9} envMapIntensity={0.25} />
      </mesh>
      {PRESENTS.map((p, i) => (
        <Present key={i} {...p} pos={[p.pos[0], driftHeight(Math.hypot(p.pos[0], p.pos[2])) - 0.06, p.pos[2]]} />
      ))}
    </group>
  )
}

/* ───────────────────────── Tree ───────────────────────── */

export const ChristmasTree = memo(function ChristmasTree({ branchCount, celebrate }: { branchCount: number; celebrate: boolean }) {
  return (
    <group>
      <TreeBase />
      <Foliage count={branchCount} />
      <Garland />
      <Ornaments />
      <FairyLights celebrate={celebrate} />
      <TreeStar celebrate={celebrate} />
      <TreeGlow />
    </group>
  )
})

/** Warm light spilling onto the snow; grows as the fairy lights come on. */
function TreeGlow() {
  const opening = useOpening()
  const front = useRef<THREE.PointLight>(null)
  const back = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const lit = opening.current.lit
    const k = 0.06 + 0.94 * THREE.MathUtils.smootherstep(lit, 0, 1)
    if (front.current) front.current.intensity = 26 * k
    if (back.current) back.current.intensity = 10 * k
  })
  return (
    <>
      <pointLight ref={front} position={[0, 2.6, 2.6]} color="#ffae5c" intensity={26} distance={16} decay={2} />
      <pointLight ref={back} position={[0, 5.5, -2.2]} color="#ffbf73" intensity={10} distance={10} decay={2} />
    </>
  )
}
