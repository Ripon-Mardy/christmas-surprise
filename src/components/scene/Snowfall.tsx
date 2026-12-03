import { useFrame, useThree } from '@react-three/fiber'
import { memo, useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32, useDisposable, useSceneTime } from './shared'
import { useOpening } from './opening'

interface SnowLayerConfig {
  /** Share of the total flake budget. */
  share: number
  /** Spawn volume: [minX, maxX], [minZ, maxZ] */
  x: [number, number]
  z: [number, number]
  top: number
  size: number
  speed: number
  opacity: number
  softness: number
  seed: number
}

/**
 * GPU snow: every flake is animated in the vertex shader from a single time
 * uniform, so a frame costs one uniform upload no matter how many flakes fall.
 */
function SnowLayer({ count, layer }: { count: number; layer: SnowLayerConfig }) {
  const time = useSceneTime()
  const opening = useOpening()
  const dpr = useThree((s) => s.viewport.dpr)

  const { geometry, material } = useMemo(() => {
    const { x, z, top, size, speed, opacity, softness, seed } = layer
    const rand = mulberry32(seed)
    const positions = new Float32Array(count * 3)
    const rnd = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      positions.set([x[0] + rand() * (x[1] - x[0]), rand() * top, z[0] + rand() * (z[1] - z[0])], i * 3)
      rnd.set([rand(), rand(), rand(), rand()], i * 4)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4))

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uTop: { value: top },
        uSize: { value: size },
        uSpeed: { value: speed },
        uOpacity: { value: opacity },
        uGlow: { value: 0 },
        uSoft: { value: softness },
        uPixelRatio: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aRand;
        uniform float uTime; uniform float uTop; uniform float uSize; uniform float uSpeed; uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float fall = uSpeed * mix(0.55, 1.45, aRand.x);
          p.y = mod(position.y - uTime * fall, uTop) - 0.2;
          // Lazy drift: two slow sines plus a constant breeze.
          float t = uTime * mix(0.25, 0.6, aRand.y);
          p.x += sin(t + aRand.z * 6.2831) * mix(0.3, 1.2, aRand.w) + sin(uTime * 0.11) * 0.6;
          p.z += cos(t * 0.8 + aRand.w * 6.2831) * 0.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float depth = -mv.z;
          gl_PointSize = uSize * mix(0.55, 1.35, aRand.w) * uPixelRatio * (10.0 / max(depth, 0.5));
          // Fade in at the top, out at the ground, and when very close to the lens.
          vAlpha = smoothstep(uTop, uTop - 2.5, p.y) * smoothstep(-0.2, 0.6, p.y) * smoothstep(0.8, 3.0, depth);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; uniform float uSoft; uniform float uGlow;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = 1.0 - smoothstep(0.5 * (1.0 - uSoft), 0.5, d);
          // Once the tree is lit, flakes catch a little of its warm light and sparkle more.
          vec3 col = mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.92, 0.76), uGlow * 0.3);
          gl_FragColor = vec4(col, a * vAlpha * uOpacity * (1.0 + uGlow * 0.3));
        }
      `,
    })
    return { geometry, material }
  }, [count, layer])
  useDisposable(geometry, material)

  useFrame(() => {
    material.uniforms.uTime.value = time.current
    material.uniforms.uPixelRatio.value = dpr
    material.uniforms.uGlow.value = opening.current.lit
    // Snow begins gently as the night fades in.
    material.uniforms.uOpacity.value = layer.opacity * THREE.MathUtils.smoothstep(opening.current.dawn, 0.15, 1)
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

/**
 * Three depth layers: fine distant flakes, mid-ground flakes, and a handful of
 * large, soft, out-of-focus flakes drifting close to the camera.
 */
const LAYERS: SnowLayerConfig[] = [
  // Fine, distant flakes
  { share: 0.55, x: [-70, 70], z: [-70, -6], top: 34, size: 1.6, speed: 1.1, opacity: 0.75, softness: 0.6, seed: 1 },
  // Mid-ground flakes around the tree
  { share: 0.38, x: [-22, 22], z: [-8, 16], top: 20, size: 2.4, speed: 0.9, opacity: 0.85, softness: 0.65, seed: 2 },
  // A few large, soft, out-of-focus flakes right by the lens
  { share: 0.05, x: [-9, 9], z: [14, 22], top: 14, size: 5.5, speed: 0.55, opacity: 0.42, softness: 1, seed: 3 },
]

/** Three depth layers of snow; `count` is the total flake budget for the device tier. */
export const Snowfall = memo(function Snowfall({ count }: { count: number }) {
  return (
    <group>
      {LAYERS.map((layer) => (
        <SnowLayer key={layer.seed} layer={layer} count={Math.max(24, Math.round(count * layer.share))} />
      ))}
    </group>
  )
})
