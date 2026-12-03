import { useFrame, useThree } from '@react-three/fiber'
import { memo, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createPineGeometry, createPineMaterial, groundHeight } from './Landscape'
import { useOpening } from './opening'
import { mulberry32, SOFT_POINT_FRAG, useDisposable, useSceneTime } from './shared'

/**
 * ─────────────────────────────────────────────────────────────
 *  A small snowy village around the clearing.
 * ─────────────────────────────────────────────────────────────
 *  Cottages with snow-laden roofs and chimneys, street lamps and a few pines.
 *  Every static part is merged into ONE vertex-coloured mesh; every window and
 *  lantern pane shares ONE shader whose `uLit` uniform follows the opening, so
 *  the village lights up house by house as the tree comes alive. Their warm
 *  halos are one point cloud. Three draw calls for the whole village (+ pines).
 */

/** Cottages, placed by angle (degrees, 0 = straight behind the tree) and distance from the tree. */
const HOUSES: { angle: number; dist: number; w: number; d: number; h: number; wall: string; roof: string }[] = [
  { angle: -84, dist: 22, w: 3.2, d: 2.8, h: 2.3, wall: '#6b4a3a', roof: '#5b1d22' },
  { angle: -63, dist: 17.5, w: 3.4, d: 2.9, h: 2.2, wall: '#7a3b32', roof: '#3a2a26' },
  { angle: -45, dist: 22, w: 2.8, d: 2.6, h: 2.6, wall: '#c2ae90', roof: '#6b1f25' },
  { angle: -27, dist: 16.5, w: 3.0, d: 2.7, h: 2.1, wall: '#4a5a78', roof: '#5b1d22' },
  { angle: -9, dist: 23, w: 3.6, d: 3.0, h: 2.5, wall: '#8a5a44', roof: '#2f2522' },
  { angle: 13, dist: 18, w: 3.1, d: 2.7, h: 2.3, wall: '#c9b79c', roof: '#7b2027' },
  { angle: 32, dist: 21.5, w: 3.4, d: 2.9, h: 2.4, wall: '#6b4a3a', roof: '#3a2a26' },
  { angle: 50, dist: 16, w: 2.9, d: 2.6, h: 2.2, wall: '#7a3b32', roof: '#2f2522' },
  { angle: 68, dist: 20, w: 3.3, d: 2.8, h: 2.5, wall: '#4a5a78', roof: '#6b1f25' },
  { angle: 86, dist: 23, w: 3.0, d: 2.7, h: 2.2, wall: '#c2ae90', roof: '#5b1d22' },
]

/** Street lamps lining the way into the clearing. */
const LAMPS: [number, number][] = [
  [-7.2, -1.8],
  [-9.6, -7.5],
  [-5.2, -12.2],
  [7.0, -2.6],
  [9.4, -8.2],
  [4.6, -12.6],
]

const LAMP_HEIGHT = 2.7
/** Each element lights up when the opening's `lit` passes its delay (house by house, then lamps). */
const LIGHT_FROM = 0.08
const LIGHT_SPAN = 0.78

const SNOW = '#eef3fb'
const TRIM = '#2a1c16'
const IRON = '#1b1f2a'

function housePlacement(h: (typeof HOUSES)[number]) {
  const a = THREE.MathUtils.degToRad(h.angle)
  const x = Math.sin(a) * h.dist
  const z = -Math.cos(a) * h.dist
  // Face the front of the clearing, where the camera stands.
  const face = Math.atan2(0 - x, 26 - z)
  return { x, z, face, y: groundHeight(x, z) }
}

/** A gable prism: triangle in XY, extruded along Z and centred. Base sits at y = 0. */
function gable(width: number, rise: number, depth: number) {
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(0, rise)
  s.lineTo(width / 2, 0)
  s.lineTo(-width / 2, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
  g.translate(0, 0, -depth / 2)
  return g
}

/** Two sloped slabs forming a pitched roof (or its snow blanket) over a ridge at y = rise. */
function pitchedRoof(width: number, rise: number, depth: number, thickness: number) {
  const half = width / 2
  const slope = Math.hypot(half, rise)
  const tilt = Math.atan2(rise, half)
  const parts = [-1, 1].map((side) => {
    const g = new THREE.BoxGeometry(slope, thickness, depth)
    g.rotateZ(-side * tilt)
    g.translate((side * half) / 2, rise / 2 + thickness * 0.5, 0)
    return g.toNonIndexed()
  })
  const merged = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return merged
}

/** Prepares a piece for merging: transformed, flat vertex colour, no uvs, non-indexed. */
function piece(geometry: THREE.BufferGeometry, color: string, matrix: THREE.Matrix4, out: THREE.BufferGeometry[]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  if (g !== geometry) geometry.dispose()
  g.applyMatrix4(matrix)
  g.deleteAttribute('uv')
  const c = new THREE.Color(color)
  const colors = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  out.push(g)
}

/** A light-up pane (window or lantern glass): uv'd plane/box with its delay and a random seed. */
function pane(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, delay: number, seed: number, out: THREE.BufferGeometry[]) {
  geometry.applyMatrix4(matrix)
  const n = geometry.attributes.position.count
  const data = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) data.set([delay, seed], i * 2)
  geometry.setAttribute('aWin', new THREE.BufferAttribute(data, 2))
  if (!geometry.index) return void out.push(geometry)
  out.push(geometry.toNonIndexed())
  geometry.dispose()
}

const m4 = () => new THREE.Matrix4()
const at = (x: number, y: number, z: number, ry = 0) => m4().makeRotationY(ry).setPosition(x, y, z)

function buildVillage() {
  const rand = mulberry32(2024)
  const solids: THREE.BufferGeometry[] = []
  const panes: THREE.BufferGeometry[] = []
  const halos: { pos: THREE.Vector3; size: number; delay: number; seed: number }[] = []

  // Houses light up in order of distance from the tree's centre line, outwards.
  const order = HOUSES.map((h, i) => ({ i, key: Math.abs(h.angle) })).sort((a, b) => a.key - b.key)
  const houseDelay = new Map(order.map((o, rank) => [o.i, LIGHT_FROM + (rank / HOUSES.length) * LIGHT_SPAN * 0.8]))

  HOUSES.forEach((h, index) => {
    const { x, z, face, y } = housePlacement(h)
    const base = at(x, y - 0.35, z, face)
    const local = (lx: number, ly: number, lz: number, ry = 0) => base.clone().multiply(at(lx, ly, lz, ry))
    const H = h.h + 0.35 // walls start below the snow so slopes never show a gap
    const rise = h.w * 0.42
    const overhang = 0.28
    const delay = houseDelay.get(index)!

    // Walls + gable ends
    piece(new THREE.BoxGeometry(h.w, H, h.d), h.wall, local(0, H / 2, 0), solids)
    piece(gable(h.w, rise, h.d), h.wall, local(0, H, 0), solids)
    // Roof, then a thick blanket of snow on top with a soft overhanging edge
    piece(pitchedRoof(h.w + overhang * 2, rise + overhang * 0.84, h.d + overhang * 2, 0.14), h.roof, local(0, H - overhang * 0.84 + 0.02, 0), solids)
    piece(pitchedRoof(h.w + overhang * 2.1, rise + overhang * 0.84, h.d + overhang * 1.9, 0.16), SNOW, local(0, H - overhang * 0.84 + 0.17, 0), solids)
    // Chimney with a snow cap
    const cx = h.w * (rand() < 0.5 ? -0.24 : 0.24)
    const cTop = H + rise * (1 - Math.abs(cx) / (h.w / 2)) + 0.55
    piece(new THREE.BoxGeometry(0.42, 1.4, 0.42), '#4b3029', local(cx, cTop - 0.7, -h.d * 0.18), solids)
    piece(new THREE.BoxGeometry(0.52, 0.12, 0.52), SNOW, local(cx, cTop + 0.04, -h.d * 0.18), solids)
    // Snow drifted against the front wall
    piece(new THREE.BoxGeometry(h.w + 0.3, 0.5, 0.6), SNOW, local(0, 0.3, h.d / 2 + 0.05), solids)

    // Front: door between two windows, a small one up in the gable
    const front = h.d / 2 + 0.012
    const doorX = h.w * (rand() < 0.5 ? -0.05 : 0.05)
    piece(new THREE.BoxGeometry(0.62, 1.12, 0.08), TRIM, local(doorX, 0.35 + 0.56, h.d / 2), solids)
    piece(new THREE.BoxGeometry(0.06, 0.06, 0.05), '#d7b46a', local(doorX + 0.2, 0.35 + 0.55, h.d / 2 + 0.05), solids)
    const winY = 0.35 + Math.min(1.25, h.h * 0.55)
    for (const side of [-1, 1]) {
      const wx = side * h.w * 0.32
      const seed = rand()
      const d = delay + rand() * 0.05
      pane(new THREE.PlaneGeometry(0.62, 0.72), local(wx, winY, front), d, seed, panes)
      piece(new THREE.BoxGeometry(0.78, 0.08, 0.14), SNOW, local(wx, winY - 0.42, front), solids) // snowy sill
      halos.push({ pos: new THREE.Vector3(wx, winY, front + 0.1).applyMatrix4(base), size: 2.4, delay: d, seed })
    }
    const atticY = H + rise * 0.36
    const atticSeed = rand()
    const atticDelay = delay + 0.04 + rand() * 0.06
    pane(new THREE.PlaneGeometry(0.42, 0.42), local(0, atticY, front), atticDelay, atticSeed, panes)
    halos.push({ pos: new THREE.Vector3(0, atticY, front + 0.1).applyMatrix4(base), size: 1.5, delay: atticDelay, seed: atticSeed })
    // One window down each side
    for (const side of [-1, 1]) {
      const seed = rand()
      const d = delay + 0.02 + rand() * 0.06
      pane(new THREE.PlaneGeometry(0.56, 0.66), local(side * (h.w / 2 + 0.012), winY, 0, (side * Math.PI) / 2), d, seed, panes)
      halos.push({ pos: new THREE.Vector3(side * (h.w / 2 + 0.1), winY, 0).applyMatrix4(base), size: 2.0, delay: d, seed })
    }
  })

  // Street lamps light up last, as the reveal completes.
  LAMPS.forEach(([x, z], i) => {
    const y = groundHeight(x, z)
    const base = at(x, y, z)
    const local = (lx: number, ly: number, lz: number) => base.clone().multiply(at(lx, ly, lz))
    const delay = LIGHT_FROM + LIGHT_SPAN * (0.72 + (i / LAMPS.length) * 0.24)
    piece(new THREE.CylinderGeometry(0.16, 0.2, 0.25, 10), IRON, local(0, 0.12, 0), solids)
    piece(new THREE.CylinderGeometry(0.045, 0.06, LAMP_HEIGHT, 8), IRON, local(0, LAMP_HEIGHT / 2, 0), solids)
    piece(new THREE.CylinderGeometry(0.2, 0.13, 0.08, 4), IRON, local(0, LAMP_HEIGHT + 0.04, 0), solids)
    piece(new THREE.ConeGeometry(0.27, 0.24, 4), IRON, local(0, LAMP_HEIGHT + 0.48, 0), solids)
    piece(new THREE.ConeGeometry(0.29, 0.1, 4), SNOW, local(0, LAMP_HEIGHT + 0.58, 0), solids)
    const glass = new THREE.BoxGeometry(0.26, 0.32, 0.26)
    glass.rotateY(Math.PI / 4)
    pane(glass, local(0, LAMP_HEIGHT + 0.24, 0), delay, 0.5 + i * 0.07, panes)
    halos.push({ pos: new THREE.Vector3(0, LAMP_HEIGHT + 0.24, 0).applyMatrix4(base), size: 3.2, delay, seed: 0.5 })
  })

  const solid = mergeGeometries(solids)!
  solids.forEach((g) => g.dispose())
  solid.computeVertexNormals()
  const glass = mergeGeometries(panes)!
  panes.forEach((g) => g.dispose())

  const halo = new THREE.BufferGeometry()
  halo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(halos.flatMap((h) => h.pos.toArray())), 3))
  halo.setAttribute('aHalo', new THREE.BufferAttribute(new Float32Array(halos.flatMap((h) => [h.size, h.delay, h.seed])), 3))

  return { solid, glass, halo }
}

/** Pines dotted between the cottages. */
function villagePines(): THREE.Matrix4[] {
  const rand = mulberry32(73)
  const houses = HOUSES.map(housePlacement)
  const out: THREE.Matrix4[] = []
  const q = new THREE.Quaternion()
  let guard = 0
  while (out.length < 16 && guard++ < 400) {
    const angle = THREE.MathUtils.degToRad(-95 + rand() * 190)
    const dist = 13 + rand() * 12
    const x = Math.sin(angle) * dist
    const z = -Math.cos(angle) * dist
    if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < 3.4)) continue
    if (LAMPS.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 1.6)) continue
    if (z > -1.5) continue
    const s = 0.75 + rand() * 0.55
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rand() * Math.PI)
    out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundHeight(x, z) - 0.1, z), q, new THREE.Vector3(s, s * (0.9 + rand() * 0.35), s)))
  }
  return out
}

const GLASS_VERT = /* glsl */ `
  attribute vec2 aWin;
  varying vec2 vUv;
  varying vec2 vWin;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vWin = aWin;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const GLASS_FRAG = /* glsl */ `
  uniform float uLit;
  uniform float uTime;
  varying vec2 vUv;
  varying vec2 vWin;
  #include <fog_pars_fragment>
  void main() {
    float on = smoothstep(vWin.x, vWin.x + 0.06, uLit);
    // A slow fireside flicker, different for every window.
    float flick = 0.93 + 0.07 * sin(uTime * (1.7 + vWin.y * 2.3) + vWin.y * 40.0) * sin(uTime * 0.9 + vWin.y * 17.0);
    vec3 night = vec3(0.045, 0.06, 0.11);
    vec3 warm = mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.8, 0.48), clamp(vUv.y * 0.55 + vWin.y * 0.45, 0.0, 1.0));
    vec3 col = mix(night, warm * 1.7 * flick, on);
    // Frame and cross-shaped glazing bars.
    vec2 d = abs(vUv - 0.5);
    float bars = max(step(0.41, max(d.x, d.y)), max(step(d.x, 0.035), step(d.y, 0.035)));
    col = mix(col, vec3(0.08, 0.055, 0.045), bars);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

export const ChristmasVillage = memo(function ChristmasVillage() {
  const time = useSceneTime()
  const opening = useOpening()
  const dpr = useThree((s) => s.viewport.dpr)
  const height = useThree((s) => s.size.height)

  const { solid, glass, halo, solidMaterial, glassMaterial, haloMaterial, pine, pineMaterial, pines } = useMemo(() => {
    const { solid, glass, halo } = buildVillage()
    const solidMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMapIntensity: 0.15 })
    const glassMaterial = new THREE.ShaderMaterial({
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLit: { value: 0 }, uTime: { value: 0 } }]),
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
    })
    const haloMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uLit: { value: 0 }, uTime: { value: 0 }, uScale: { value: 400 } },
      vertexShader: /* glsl */ `
        attribute vec3 aHalo;
        uniform float uLit; uniform float uTime; uniform float uScale;
        varying float vAlpha;
        void main() {
          float on = smoothstep(aHalo.y, aHalo.y + 0.08, uLit);
          float flick = 0.9 + 0.1 * sin(uTime * (1.7 + aHalo.z * 2.3) + aHalo.z * 40.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // Fades into the haze with distance, like the fog on everything else.
          vAlpha = on * flick * (1.0 - smoothstep(30.0, 120.0, -mv.z));
          gl_PointSize = aHalo.x * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        ${SOFT_POINT_FRAG}
        varying float vAlpha;
        void main() {
          float a = softDisc(gl_PointCoord);
          gl_FragColor = vec4(vec3(1.0, 0.7, 0.36), a * a * 0.55 * vAlpha);
        }
      `,
    })
    return { solid, glass, halo, solidMaterial, glassMaterial, haloMaterial, pine: createPineGeometry(), pineMaterial: createPineMaterial(), pines: villagePines() }
  }, [])
  useDisposable(solid, glass, halo, solidMaterial, glassMaterial, haloMaterial, pine, pineMaterial)

  useFrame(({ camera }) => {
    const lit = opening.current.lit
    glassMaterial.uniforms.uLit.value = lit
    glassMaterial.uniforms.uTime.value = time.current
    haloMaterial.uniforms.uLit.value = lit
    haloMaterial.uniforms.uTime.value = time.current
    // World-size halos: pixels per world unit at distance 1.
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov)
    haloMaterial.uniforms.uScale.value = (height * dpr * 0.5) / Math.tan(fov / 2)
  })

  return (
    <group>
      <mesh geometry={solid} material={solidMaterial} />
      <mesh geometry={glass} material={glassMaterial} />
      <instancedMesh
        args={[pine, pineMaterial, pines.length]}
        ref={(mesh) => {
          if (!mesh) return
          pines.forEach((mat, i) => mesh.setMatrixAt(i, mat))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      />
      <points geometry={halo} material={haloMaterial} frustumCulled={false} />
    </group>
  )
})
