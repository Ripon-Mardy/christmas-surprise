import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { useOpening } from './opening'
import { getGlowTexture, mulberry32, STAR_POSITION, TREE, useDisposable, useSceneTime } from './shared'

/* ────────────────────────────────────────────────────────────
 *  Burst: a soft bloom of golden sparks, fully GPU-animated.
 * ──────────────────────────────────────────────────────────── */

function createBurstMaterial(spread: number, life: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStart: { value: -100 },
      uOrigin: { value: new THREE.Vector3() },
      uSpread: { value: spread },
      uLife: { value: life },
      uPixelRatio: { value: 1 },
      uMap: { value: getGlowTexture() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aDir; // xyz direction, w speed
      attribute vec2 aSeed;
      uniform float uTime; uniform float uStart; uniform vec3 uOrigin; uniform float uSpread; uniform float uLife; uniform float uPixelRatio;
      varying float vAlpha; varying float vWarm;
      void main() {
        float age = uTime - uStart;
        float life = uLife * mix(0.7, 1.15, aSeed.x);
        float k = clamp(age / life, 0.0, 1.0);
        float travel = (1.0 - exp(-age * 2.4)) / 2.4;
        vec3 p = uOrigin + aDir.xyz * aDir.w * uSpread * travel;
        p.y -= 0.35 * age * age;                       // gentle gravity
        p.x += sin(age * 1.7 + aSeed.y * 6.28) * 0.15 * k; // lazy flutter
        vAlpha = (age < 0.0 || age > life) ? 0.0 : pow(1.0 - k, 1.4) * smoothstep(0.0, 0.08, age) * (0.75 + 0.25 * sin(age * 6.0 + aSeed.y * 20.0));
        vWarm = aSeed.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = mix(10.0, 26.0, aSeed.x) * (1.0 - 0.5 * k) * uPixelRatio * (12.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying float vAlpha; varying float vWarm;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
        if (a < 0.003) discard;
        vec3 gold = mix(vec3(1.0, 0.78, 0.38), vec3(1.0, 0.93, 0.75), vWarm);
        gl_FragColor = vec4(gold * 1.4, a);
      }
    `,
  })
}

function useBurst(count: number, spread: number, life: number, seed: number) {
  const { geometry, material } = useMemo(() => {
    const rand = mulberry32(seed)
    const dirs = new Float32Array(count * 4)
    const seeds = new Float32Array(count * 2)
    const v = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
      if (v.lengthSq() < 0.0001) v.set(0, 1, 0)
      v.normalize()
      v.y = v.y * 0.8 + 0.25 // bias upward like rising embers
      dirs.set([v.x, v.y, v.z, 0.35 + Math.pow(rand(), 0.6) * 0.65], i * 4)
      seeds.set([rand(), rand()], i * 2)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('aDir', new THREE.BufferAttribute(dirs, 4))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2))
    return { geometry, material: createBurstMaterial(spread, life) }
  }, [count, spread, life, seed])
  useDisposable(geometry, material)
  return { geometry, material }
}

/** Golden sparkle burst from the star the moment it ignites in the opening. */
export function RevealBurst({ count = 240 }: { count?: number }) {
  const time = useSceneTime()
  const opening = useOpening()
  const dpr = useThree((s) => s.viewport.dpr)
  const { geometry, material } = useBurst(count, 7, 3.4, 77)
  const last = useRef(-1)

  useFrame(() => {
    const { burstAt } = opening.current
    if (burstAt !== last.current) {
      last.current = burstAt
      material.uniforms.uStart.value = burstAt >= 0 ? burstAt : -100
      material.uniforms.uOrigin.value.copy(STAR_POSITION)
    }
    material.uniforms.uTime.value = time.current
    material.uniforms.uPixelRatio.value = dpr
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

/**
 * Warm golden motes drifting slowly up and around the tree. They gather as the
 * tree lights come on. Fully shader-animated from one time value.
 */
export function TreeMotes({ count }: { count: number }) {
  const time = useSceneTime()
  const opening = useOpening()
  const dpr = useThree((s) => s.viewport.dpr)
  const { geometry, material } = useMemo(() => {
    const rand = mulberry32(1712)
    const seeds = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) seeds.set([rand(), rand(), rand(), rand()], i * 4)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uIntensity: { value: 0 },
        uBaseY: { value: TREE.baseY },
        uHeight: { value: TREE.height },
        uRadius: { value: TREE.baseRadius },
        uMap: { value: getGlowTexture() },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime; uniform float uPixelRatio; uniform float uIntensity;
        uniform float uBaseY; uniform float uHeight; uniform float uRadius;
        varying float vAlpha; varying float vWarm;
        void main() {
          // Each mote rises slowly through the tree's height, then starts again at the bottom.
          float cycle = 14.0 + aSeed.x * 10.0;
          float k = fract(uTime / cycle + aSeed.y);
          float h = k * 1.1;
          float radius = (uRadius * (1.0 - min(h, 1.0)) + 0.4) * (1.05 + aSeed.z * 0.55);
          float angle = aSeed.w * 6.2832 + uTime * (0.08 + aSeed.x * 0.08) * (aSeed.z > 0.5 ? 1.0 : -1.0);
          vec3 p = vec3(cos(angle) * radius, uBaseY + h * uHeight, sin(angle) * radius);
          p.x += sin(uTime * 0.7 + aSeed.y * 30.0) * 0.12;
          p.y += sin(uTime * 0.9 + aSeed.w * 20.0) * 0.1;
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + aSeed.z * 1.6) + aSeed.x * 40.0);
          vAlpha = uIntensity * tw * smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.82, 1.0, k));
          vWarm = aSeed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(9.0, 20.0, aSeed.x) * uPixelRatio * (12.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha; varying float vWarm;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
          if (a < 0.003) discard;
          vec3 gold = mix(vec3(1.0, 0.76, 0.36), vec3(1.0, 0.92, 0.7), vWarm);
          gl_FragColor = vec4(gold * 1.3, a);
        }
      `,
    })
    return { geometry, material }
  }, [count])
  useDisposable(geometry, material)

  useFrame((_, delta) => {
    const u = material.uniforms
    u.uTime.value = time.current
    u.uPixelRatio.value = dpr
    u.uIntensity.value = THREE.MathUtils.damp(u.uIntensity.value, 0.15 + 0.85 * opening.current.lit, 3, delta)
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

/** Christmas Day: slow, warm blooms of light drifting over the clearing. */
export function CelebrationBursts({ active }: { active: boolean }) {
  const time = useSceneTime()
  const dpr = useThree((s) => s.viewport.dpr)
  const a = useBurst(160, 5, 3.8, 3)
  const b = useBurst(160, 5, 3.8, 4)
  const c = useBurst(160, 5, 3.8, 5)
  const bursts = [a, b, c]
  const next = useRef({ at: 0, index: 0 })
  const rand = useMemo(() => mulberry32(8), [])

  useFrame(() => {
    const t = time.current
    for (const { material } of bursts) {
      material.uniforms.uTime.value = t
      material.uniforms.uPixelRatio.value = dpr
    }
    if (!active || t < next.current.at) return
    const target = bursts[next.current.index % bursts.length].material
    target.uniforms.uStart.value = t
    target.uniforms.uOrigin.value.set((rand() - 0.5) * 14, 9 + rand() * 5, -4 - rand() * 8)
    next.current.index++
    next.current.at = t + 1.6 + rand() * 1.4
  })

  if (!active) return null
  return (
    <group>
      {bursts.map(({ geometry, material }, i) => (
        <points key={i} geometry={geometry} material={material} frustumCulled={false} />
      ))}
    </group>
  )
}

/* ────────────────────────────────────────────────────────────
 *  Trail: ring buffer of sparkles emitted from a moving point.
 * ──────────────────────────────────────────────────────────── */

export function SparkleTrail({ emitter, emitting, count }: { emitter: RefObject<THREE.Vector3>; emitting: RefObject<boolean>; count: number }) {
  const time = useSceneTime()
  const dpr = useThree((s) => s.viewport.dpr)
  const cursor = useRef({ index: 0, carry: 0 })
  const rand = useMemo(() => mulberry32(31), [])

  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const birth = new Float32Array(count).fill(-1000)
    const seed = new Float32Array(count * 3)
    const r = mulberry32(count)
    for (let i = 0; i < count * 3; i++) seed[i] = r()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aBirth', new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uMap: { value: getGlowTexture() } },
      vertexShader: /* glsl */ `
        attribute float aBirth; attribute vec3 aSeed;
        uniform float uTime; uniform float uPixelRatio;
        varying float vAlpha; varying float vWarm;
        void main() {
          float life = mix(1.4, 2.6, aSeed.x);
          float age = uTime - aBirth;
          float k = clamp(age / life, 0.0, 1.0);
          vec3 p = position;
          p += (aSeed - 0.5) * vec3(1.2, 0.8, 1.2) * age;  // spread out
          p.y -= 0.45 * age;                               // sprinkle downward
          vAlpha = (age < 0.0 || age > life) ? 0.0 : pow(1.0 - k, 1.6) * (0.7 + 0.3 * sin(age * 9.0 + aSeed.z * 30.0));
          vWarm = aSeed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(14.0, 34.0, aSeed.y) * (1.0 - 0.6 * k) * uPixelRatio * (12.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha; varying float vWarm;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
          if (a < 0.003) discard;
          gl_FragColor = vec4(mix(vec3(1.0, 0.76, 0.35), vec3(1.0, 0.95, 0.82), vWarm) * 1.5, a);
        }
      `,
    })
    return { geometry, material }
  }, [count])
  useDisposable(geometry, material)

  useFrame((_, delta) => {
    const t = time.current
    material.uniforms.uTime.value = t
    material.uniforms.uPixelRatio.value = dpr
    if (!emitting.current || !emitter.current) return

    const rate = 110 // sparkles per second
    const c = cursor.current
    c.carry += rate * Math.min(delta, 1 / 20)
    const spawn = Math.floor(c.carry)
    if (spawn === 0) return
    c.carry -= spawn

    const pos = geometry.attributes.position as THREE.BufferAttribute
    const birth = geometry.attributes.aBirth as THREE.BufferAttribute
    const e = emitter.current
    for (let i = 0; i < spawn; i++) {
      const idx = c.index
      pos.setXYZ(idx, e.x + (rand() - 0.5) * 0.6, e.y + (rand() - 0.5) * 0.5, e.z + (rand() - 0.5) * 0.6)
      // Stagger births within the frame so the trail is continuous, not clumped.
      birth.setX(idx, t - (i / spawn) * delta)
      c.index = (c.index + 1) % count
    }
    pos.needsUpdate = true
    birth.needsUpdate = true
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
