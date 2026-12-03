import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { configurePoseCamera, getLayoutMode, getMoonNdc, ndcToWorld } from './cameraPoses'
import { getGlowTexture, mulberry32, SOFT_POINT_FRAG, useDisposable, useSceneTime } from './shared'

export const SKY_COLORS = {
  zenith: '#030816',
  mid: '#0a1734',
  horizon: '#1d3560',
  fog: '#13254a',
}

const MOON_DISTANCE = 170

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
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 aData;
        uniform float uTime; uniform float uPixelRatio;
        varying float vAlpha; varying float vWarm;
        void main() {
          float tw = 0.65 + 0.35 * sin(uTime * aData.z + aData.y);
          vAlpha = tw * smoothstep(0.03, 0.2, normalize(position).y);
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
  useFrame(() => {
    material.uniforms.uTime.value = time.current
    material.uniforms.uPixelRatio.value = dpr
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

  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[7, 48, 32]} />
        <meshBasicMaterial map={texture} fog={false} toneMapped={false} color="#fff6e2" />
      </mesh>
      <sprite scale={[48, 48, 1]} renderOrder={-8}>
        <spriteMaterial map={glow} color="#b9c9ee" transparent opacity={0.4} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite scale={[110, 110, 1]} renderOrder={-8}>
        <spriteMaterial map={glow} color="#5d74b3" transparent opacity={0.18} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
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
      {/* Cool moonlight from the moon's direction */}
      <directionalLight position={moonDir.clone().multiplyScalar(50)} color="#9fb6ff" intensity={0.9} />
    </>
  )
}
