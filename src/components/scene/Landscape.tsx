import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32, useDisposable } from './shared'

/** Smooth, cheap value noise built from layered sines — plenty for rolling snow. */
function rolling(x: number, z: number) {
  return (
    Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05) * 1.6 +
    Math.sin(x * 0.11 + z * 0.07) * 0.55 +
    Math.cos(z * 0.13 - x * 0.05) * 0.4 +
    Math.sin(x * 0.31 + z * 0.27) * 0.08
  )
}

/** Height of the snow surface at (x, z) — the clearing round the tree stays gently flat. */
export function groundHeight(x: number, z: number) {
  const d = Math.hypot(x, z)
  return rolling(x, z) * THREE.MathUtils.smoothstep(d, 7, 34) + (d > 60 ? (d - 60) * 0.04 : 0) - 0.02
}

/** A snowy pine (four frosted tiers and a trunk) as one vertex-coloured geometry. */
export function createPineGeometry() {
  const tiers: THREE.BufferGeometry[] = []
  const green = new THREE.Color('#0f3b2b')
  const frost = new THREE.Color('#dfe9f5')
  for (let t = 0; t < 4; t++) {
    const r = 1.25 - t * 0.25
    const g = new THREE.ConeGeometry(r, 1.5, 8, 4).toNonIndexed()
    g.translate(0, 1.1 + t * 0.8, 0)
    const pos = g.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    const minY = 1.1 + t * 0.8 - 0.75
    for (let v = 0; v < pos.count; v++) {
      // Snow sits on the upper face of each tier.
      const local = (pos.getY(v) - minY) / 1.5
      c.copy(green).lerp(frost, local > 0.7 ? 0.6 : 0.02)
      colors.set([c.r, c.g, c.b], v * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    tiers.push(g)
  }
  const trunk = new THREE.CylinderGeometry(0.14, 0.18, 0.8, 6).toNonIndexed()
  trunk.translate(0, 0.4, 0)
  trunk.deleteAttribute('uv')
  const tc = new Float32Array(trunk.attributes.position.count * 3).fill(0.12)
  trunk.setAttribute('color', new THREE.BufferAttribute(tc, 3))
  const geometry = mergeGeometries([...tiers, trunk])!
  tiers.forEach((g) => g.dispose())
  trunk.dispose()
  geometry.computeVertexNormals()
  return geometry
}

export function createPineMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, envMapIntensity: 0 })
}

function SnowGround() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(420, 420, 160, 160)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const base = new THREE.Color('#e3ecfa')
    const shade = new THREE.Color('#aebfe0')
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const d = Math.hypot(x, z)
      // Keep the clearing around the tree and the camera foreground gently flat.
      const flat = THREE.MathUtils.smoothstep(d, 7, 34)
      const h = rolling(x, z) * flat + (d > 60 ? (d - 60) * 0.04 : 0)
      pos.setY(i, h - 0.02)
      c.copy(base).lerp(shade, THREE.MathUtils.clamp(0.5 - h * 0.18, 0, 1) * 0.7)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [])
  useDisposable(geometry)

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={0.92} metalness={0} envMapIntensity={0} />
    </mesh>
  )
}

/** Soft snow dunes in the middle distance. */
function Hills() {
  const hills = useMemo(() => {
    const rand = mulberry32(21)
    return Array.from({ length: 9 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1
      const x = side * (18 + rand() * 55)
      const z = -30 - rand() * 55
      const s = 14 + rand() * 18
      return { position: [x, -s * 0.78, z] as [number, number, number], scale: [s * 1.6, s, s] as [number, number, number] }
    })
  }, [])

  return (
    <group>
      {hills.map((h, i) => (
        <mesh key={i} position={h.position} scale={h.scale}>
          <sphereGeometry args={[1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#d9e3f4" roughness={0.95} envMapIntensity={0} />
        </mesh>
      ))}
    </group>
  )
}

/** Distant snow-capped range; fog turns it into a soft blue silhouette. */
function Mountains() {
  const geometry = useMemo(() => {
    const rand = mulberry32(5)
    const parts: THREE.BufferGeometry[] = []
    const rock = new THREE.Color('#2a3a5e')
    const snow = new THREE.Color('#eef3ff')
    const c = new THREE.Color()
    for (let i = 0; i < 16; i++) {
      const height = 26 + rand() * 34
      const radius = height * (0.9 + rand() * 0.5)
      const g = new THREE.ConeGeometry(radius, height, 9, 6)
      const pos = g.attributes.position as THREE.BufferAttribute
      const colors = new Float32Array(pos.count * 3)
      for (let v = 0; v < pos.count; v++) {
        const y = pos.getY(v)
        const t = (y + height / 2) / height
        if (t < 0.99) {
          pos.setX(v, pos.getX(v) + (rand() - 0.5) * radius * 0.18)
          pos.setZ(v, pos.getZ(v) + (rand() - 0.5) * radius * 0.18)
          pos.setY(v, y + (rand() - 0.5) * height * 0.05)
        }
        const snowLine = 0.45 + rand() * 0.12
        c.copy(rock).lerp(snow, THREE.MathUtils.smoothstep(t, snowLine - 0.08, snowLine + 0.06))
        colors.set([c.r, c.g, c.b], v * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      const angle = -Math.PI * 0.92 + (i / 15) * Math.PI * 0.84 + (rand() - 0.5) * 0.08
      const dist = 150 + rand() * 30
      g.translate(Math.cos(angle) * dist, height / 2 - 6, Math.sin(angle) * dist)
      parts.push(g.toNonIndexed())
      g.dispose()
    }
    const merged = mergeGeometries(parts)!
    parts.forEach((p) => p.dispose())
    merged.computeVertexNormals()
    return merged
  }, [])
  useDisposable(geometry)

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors flatShading roughness={0.9} envMapIntensity={0} />
    </mesh>
  )
}

/** Instanced snowy pines that give the clearing a sense of place and depth. */
function Forest({ count }: { count: number }) {
  const { geometry, material, matrices } = useMemo(() => {
    const geometry = createPineGeometry()
    const material = createPineMaterial()

    const rand = mulberry32(99)
    const matrices: THREE.Matrix4[] = []
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    let guard = 0
    while (matrices.length < count && guard++ < count * 20) {
      const angle = rand() * Math.PI * 2
      const dist = 26 + Math.pow(rand(), 0.8) * 70
      const x = Math.cos(angle) * dist
      const z = Math.sin(angle) * dist
      // Keep the foreground and the view corridor towards the tree open.
      if (z > -12) continue
      const s = 0.8 + rand() * 1.1 + dist * 0.01
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI)
      m.compose(new THREE.Vector3(x, rolling(x, z) * THREE.MathUtils.smoothstep(dist, 7, 34) - 0.1, z), q, new THREE.Vector3(s, s * (0.9 + rand() * 0.4), s))
      matrices.push(m.clone())
    }
    return { geometry, material, matrices }
  }, [count])
  useDisposable(geometry, material)

  return (
    <instancedMesh
      args={[geometry, material, matrices.length]}
      ref={(mesh) => {
        if (!mesh) return
        matrices.forEach((mat, i) => mesh.setMatrixAt(i, mat))
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      }}
    />
  )
}

export function Landscape({ forestCount }: { forestCount: number }) {
  return (
    <group>
      <SnowGround />
      <Hills />
      <Mountains />
      <Forest count={forestCount} />
    </group>
  )
}
