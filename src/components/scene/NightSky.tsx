import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { configurePoseCamera, getLayoutMode, getMoonNdc, ndcToWorld } from './cameraPoses'
import { useOpening } from './opening'
import { getGlowTexture, mulberry32, SOFT_POINT_FRAG, useDisposable, useSceneTime } from './shared'

export const SKY_COLORS = {
  zenith: '#030816',
  mid: '#0a1734',
  horizon: '#1d3560',
  fog: '#13254a',
}

/** Beyond the mountains (≤ 180) but inside the sky dome (260), so peaks can only pass in front of it. */
const MOON_DISTANCE = 236
const MOON_RADIUS = 13

/** Gradient dome with a faint moon glow baked into the sky. */
function SkyDome({ moonDir }: { moonDir: THREE.Vector3 }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenith: { value: new THREE.Color(SKY_COLORS.zenith) },
          uMid: { value: new THREE.Color(SKY_COLORS.mid) },
          uHorizon: { value: new THREE.Color(SKY_COLORS.horizon) },
          uMoonDir: { value: moonDir },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uMoonDir;
          varying vec3 vDir;
          void main() {
            float y = vDir.y;
            vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.22, y));
            col = mix(col, uZenith, smoothstep(0.2, 0.75, y));
            float m = max(dot(normalize(vDir), normalize(uMoonDir)), 0.0);
            col += vec3(0.32, 0.38, 0.55) * pow(m, 28.0) * 0.55;   // halo
            col += vec3(0.12, 0.16, 0.28) * pow(m, 5.0) * 0.35;    // wide wash
            // Subtle aurora-like band near the horizon for depth.
            col += vec3(0.05, 0.09, 0.12) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.08, 0.3, y));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [moonDir],
  )
  useDisposable(material)
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[260, 32, 16]} />
    </mesh>
  )
}

function TwinklingStars({ count }: { count: number }) {
  const time = useSceneTime()
  const { geometry, material } = useMemo(() => {
    const rand = mulberry32(7)
    const positions = new Float32Array(count * 3)
    const attrs = new Float32Array(count * 4) // size, phase, speed, warmth
    for (let i = 0; i < count; i++) {
      // Uniform on the upper hemisphere, biased away from the horizon haze.
      const u = rand()
      const y = 0.04 + Math.pow(u, 0.85) * 0.96
      const theta = rand() * Math.PI * 2
      const r = Math.sqrt(1 - y * y)
      positions.set([Math.cos(theta) * r * 220, y * 220, Math.sin(theta) * r * 220], i * 3)
      const bright = rand() < 0.06
      attrs.set([bright ? 2.4 + rand() * 1.6 : 0.8 + rand() * 1.3, rand() * Math.PI * 2, 0.5 + rand() * 1.8, rand()], i * 4)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aData', new THREE.BufferAttribute(attrs, 4))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uFade: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 aData;
        uniform float uTime; uniform float uPixelRatio; uniform float uFade;
        varying float vAlpha; varying float vWarm;
        void main() {
          float tw = 0.65 + 0.35 * sin(uTime * aData.z + aData.y);
          // Stars come out one by one as the night fades in (bright ones first).
          float appear = smoothstep(aData.y / 6.2832 * 0.7, aData.y / 6.2832 * 0.7 + 0.3, uFade + (aData.x > 2.3 ? 0.2 : 0.0));
          vAlpha = tw * appear * smoothstep(0.03, 0.2, normalize(position).y);
          vWarm = aData.w;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aData.x * uPixelRatio * (0.85 + 0.3 * tw);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        ${SOFT_POINT_FRAG}
        varying float vAlpha; varying float vWarm;
        void main() {
          float a = softDisc(gl_PointCoord);
          vec3 cool = vec3(0.78, 0.86, 1.0);
          vec3 warm = vec3(1.0, 0.9, 0.74);
          gl_FragColor = vec4(mix(cool, warm, step(0.82, vWarm)), a * vAlpha);
        }
      `,
    })
    return { geometry, material }
  }, [count])
  useDisposable(geometry, material)

  const dpr = useThree((s) => s.viewport.dpr)
  const opening = useOpening()
  useFrame(() => {
    material.uniforms.uTime.value = time.current
    material.uniforms.uPixelRatio.value = dpr
    material.uniforms.uFade.value = opening.current.dawn * 1.15
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-9} />
}

function makeMoonTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size * 0.42, size * 0.4, 10, size / 2, size / 2, size / 2)
  g.addColorStop(0, '#fffaf0')
  g.addColorStop(0.7, '#f2ead6')
  g.addColorStop(1, '#d8cfb8')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  // Soft "maria" blotches for a believable lunar surface.
  const rand = mulberry32(11)
  for (let i = 0; i < 26; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = 6 + rand() * 34
    const m = ctx.createRadialGradient(x, y, 0, x, y, r)
    m.addColorStop(0, `rgba(150,140,125,${0.12 + rand() * 0.16})`)
    m.addColorStop(1, 'rgba(150,140,125,0)')
    ctx.fillStyle = m
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function Moon({ direction }: { direction: THREE.Vector3 }) {
  const texture = useMemo(makeMoonTexture, [])
  useDisposable(texture)
  const glow = getGlowTexture()
  const pos = useMemo(() => direction.clone().multiplyScalar(MOON_DISTANCE), [direction])
  const opening = useOpening()
  const time = useSceneTime()
  const disc = useRef<THREE.MeshBasicMaterial>(null)
  const halo = useRef<THREE.SpriteMaterial>(null)
  const wash = useRef<THREE.SpriteMaterial>(null)
  const DISC = useMemo(() => new THREE.Color('#fff6e2'), [])

  useFrame(() => {
    // The moon slowly brightens as the night fades in, then breathes very gently.
    const k = THREE.MathUtils.smootherstep(opening.current.dawn, 0, 1)
    const breathe = 1 + Math.sin(time.current * 0.35) * 0.06
    disc.current?.color.copy(DISC).multiplyScalar(0.35 + 1.2 * k)
    if (halo.current) halo.current.opacity = 0.55 * k * breathe
    if (wash.current) wash.current.opacity = 0.26 * k * breathe
  })

  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[MOON_RADIUS, 48, 32]} />
        <meshBasicMaterial ref={disc} map={texture} fog={false} toneMapped={false} color="#fff6e2" />
      </mesh>
      <sprite scale={[MOON_RADIUS * 6.5, MOON_RADIUS * 6.5, 1]} renderOrder={-8}>
        <spriteMaterial ref={halo} map={glow} color="#b9c9ee" transparent opacity={0.4} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite scale={[MOON_RADIUS * 15, MOON_RADIUS * 15, 1]} renderOrder={-8}>
        <spriteMaterial ref={wash} map={glow} color="#5d74b3" transparent opacity={0.18} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  )
}

/** A soft wisp of cloud, painted once from overlapping blobs. */
function makeCloudTexture() {
  const w = 512
  const h = 192
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const rand = mulberry32(42)
  for (let i = 0; i < 46; i++) {
    // Blobs cluster along a long, slightly arched band, thinning towards the ends.
    const u = rand()
    const x = w * (0.1 + 0.8 * u)
    const y = h * (0.55 - Math.sin(u * Math.PI) * 0.12 + (rand() - 0.5) * 0.18)
    const r = h * (0.12 + rand() * 0.22) * (0.55 + Math.sin(u * Math.PI) * 0.6)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(255,255,255,0.26)')
    g.addColorStop(0.6, 'rgba(255,255,255,0.1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const CLOUDS = 9
const CLOUD_DISTANCE = 140

/** A few moonlit clouds drifting slowly across the sky (and, now and then, over the moon). */
function Clouds() {
  const time = useSceneTime()
  const opening = useOpening()
  const group = useRef<THREE.Group>(null)
  const { texture, clouds } = useMemo(() => {
    const texture = makeCloudTexture()
    const rand = mulberry32(17)
    const clouds = Array.from({ length: CLOUDS }, (_, i) => {
      const angle = -Math.PI / 2 + ((i + rand() * 0.6) / CLOUDS - 0.5) * Math.PI * 1.6
      const elev = THREE.MathUtils.degToRad(9 + rand() * 22)
      const w = 70 + rand() * 60
      const material = new THREE.SpriteMaterial({
        map: texture,
        color: new THREE.Color('#8196cc').lerp(new THREE.Color('#d0daf2'), rand() * 0.6),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        rotation: (rand() - 0.5) * 0.12,
      })
      return {
        material,
        opacity: 0.2 + rand() * 0.22,
        position: new THREE.Vector3(
          Math.cos(angle) * Math.cos(elev) * CLOUD_DISTANCE,
          Math.sin(elev) * CLOUD_DISTANCE,
          Math.sin(angle) * Math.cos(elev) * CLOUD_DISTANCE,
        ),
        scale: [w * (rand() < 0.5 ? -1 : 1), w * (0.3 + rand() * 0.1), 1] as [number, number, number],
      }
    })
    return { texture, clouds }
  }, [])
  useDisposable(texture, ...clouds.map((c) => c.material))

  useFrame(() => {
    // A very slow drift: the whole layer turns about the sky (~1° every 12 s).
    if (group.current) group.current.rotation.y = time.current * 0.0015
    const k = opening.current.dawn
    for (const c of clouds) c.material.opacity = c.opacity * k
  })

  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <sprite key={i} material={c.material} position={c.position} scale={c.scale} renderOrder={-7} />
      ))}
    </group>
  )
}

export function NightSky({ starCount }: { starCount: number }) {
  // Placed in screen space of the main shot so it always sits in open sky, on any screen shape.
  const size = useThree((s) => s.size)
  const mode = getLayoutMode(size.width, size.height)
  const aspect = size.width / Math.max(1, size.height)
  const moonDir = useMemo(() => {
    const cam = configurePoseCamera(new THREE.PerspectiveCamera(), mode, aspect)
    const [x, y] = getMoonNdc(mode)
    return ndcToWorld(cam, x, y, MOON_DISTANCE, new THREE.Vector3()).normalize()
  }, [mode, aspect])

  return (
    <>
      <SkyDome moonDir={moonDir} />
      <TwinklingStars count={starCount} />
      <Moon direction={moonDir} />
      <Clouds />
      {/* Cool moonlight from the moon's direction */}
      <directionalLight position={moonDir.clone().multiplyScalar(50)} color="#9fb6ff" intensity={0.9} />
    </>
  )
}
