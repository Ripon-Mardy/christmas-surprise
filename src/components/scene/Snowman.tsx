import { useFrame } from '@react-three/fiber'
import { memo, useRef } from 'react'
import * as THREE from 'three'
import { groundHeight } from './Landscape'
import { useSceneTime } from './shared'

/** In the clearing, left of the tree: in open snow between the message and the tree on wide screens. */
const POSITION: [number, number, number] = [-4.5, 0, 2.7]
/** Turned towards the camera. */
const FACING = Math.atan2(0 - POSITION[0], 26 - POSITION[2])

const SNOW = '#f3f6fc'
const COAL = '#15161b'
const SCARF = '#b3121f'
const SCARF_STRIPE = '#f3e5c8'

function Snow({ position, radius, scale = [1, 1, 1] }: { position: [number, number, number]; radius: number; scale?: [number, number, number] }) {
  return (
    <mesh position={position} scale={scale}>
      <sphereGeometry args={[radius, 32, 24]} />
      <meshStandardMaterial color={SNOW} roughness={0.95} envMapIntensity={0.25} />
    </mesh>
  )
}

/**
 * A friendly snowman with a black hat and a red scarf. He sways very gently
 * from the base, his head bobs a little and the end of his scarf flutters.
 */
export const Snowman = memo(function Snowman() {
  const time = useSceneTime()
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)

  useFrame(() => {
    const t = time.current
    if (body.current) {
      body.current.rotation.z = Math.sin(t * 0.9) * 0.025
      body.current.rotation.x = Math.sin(t * 0.7 + 1) * 0.015
    }
    if (head.current) {
      head.current.rotation.z = Math.sin(t * 0.9 - 0.6) * 0.05
      head.current.rotation.y = Math.sin(t * 0.4) * 0.12
    }
    if (tail.current) {
      tail.current.rotation.z = -0.15 + Math.sin(t * 2.6) * 0.12
      tail.current.rotation.x = Math.sin(t * 1.9 + 0.5) * 0.1
    }
  })

  return (
    <group position={[POSITION[0], groundHeight(POSITION[0], POSITION[2]), POSITION[2]]} rotation={[0, FACING, 0]}>
      {/* A little drift of snow round his base */}
      <mesh position={[0, -0.05, 0]} scale={[1.25, 0.22, 1.25]}>
        <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={SNOW} roughness={0.95} envMapIntensity={0.2} />
      </mesh>

      <group ref={body}>
        <Snow position={[0, 0.6, 0]} radius={0.72} scale={[1, 0.92, 1]} />
        <Snow position={[0, 1.42, 0]} radius={0.52} scale={[1, 0.95, 1]} />
        {/* Coal buttons */}
        {[1.62, 1.42, 1.22].map((y, i) => (
          <mesh key={i} position={[0, y, 0.5 - Math.abs(y - 1.42) * 0.35]}>
            <sphereGeometry args={[0.05, 10, 8]} />
            <meshStandardMaterial color={COAL} roughness={0.6} />
          </mesh>
        ))}
        {/* Twig arms, one raised in a wave */}
        <Twig from={[0.45, 1.5, 0]} to={[1.15, 2.05, 0.1]} />
        <Twig from={[-0.45, 1.5, 0]} to={[-1.1, 1.3, 0.15]} />

        {/* Scarf */}
        <mesh position={[0, 1.83, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.09, 12, 32]} />
          <meshStandardMaterial color={SCARF} roughness={0.8} />
        </mesh>
        <group ref={tail} position={[0.2, 1.8, 0.3]}>
          <mesh position={[0.05, -0.28, 0]} rotation={[0, 0, 0.12]}>
            <boxGeometry args={[0.2, 0.56, 0.06]} />
            <meshStandardMaterial color={SCARF} roughness={0.8} />
          </mesh>
          {[-0.12, -0.36].map((y) => (
            <mesh key={y} position={[0.05 - y * 0.12, y - 0.04, 0.032]} rotation={[0, 0, 0.12]}>
              <boxGeometry args={[0.2, 0.05, 0.01]} />
              <meshStandardMaterial color={SCARF_STRIPE} roughness={0.8} />
            </mesh>
          ))}
        </group>

        {/* Head */}
        <group ref={head} position={[0, 2.12, 0]}>
          <Snow position={[0, 0, 0]} radius={0.38} />
          {/* Eyes and smile */}
          {[-0.13, 0.13].map((x) => (
            <mesh key={x} position={[x, 0.08, 0.34]}>
              <sphereGeometry args={[0.04, 10, 8]} />
              <meshStandardMaterial color={COAL} roughness={0.5} />
            </mesh>
          ))}
          {[-0.16, -0.08, 0, 0.08, 0.16].map((x) => (
            <mesh key={x} position={[x, -0.13 + x * x * 1.4, 0.345 - Math.abs(x) * 0.25]}>
              <sphereGeometry args={[0.022, 8, 6]} />
              <meshStandardMaterial color={COAL} roughness={0.5} />
            </mesh>
          ))}
          {/* Carrot nose */}
          <mesh position={[0, -0.02, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.055, 0.32, 12]} />
            <meshStandardMaterial color="#e07a1f" roughness={0.6} />
          </mesh>
          {/* Rosy cheeks */}
          {[-0.22, 0.22].map((x) => (
            <mesh key={x} position={[x, -0.04, 0.28]} scale={[1, 0.7, 0.4]}>
              <sphereGeometry args={[0.06, 10, 8]} />
              <meshStandardMaterial color="#f2a0a0" roughness={0.9} transparent opacity={0.55} />
            </mesh>
          ))}
          {/* Black top hat with a red band and a sprig of holly */}
          <group position={[0, 0.3, 0]} rotation={[0, 0, -0.1]}>
            <mesh>
              <cylinderGeometry args={[0.42, 0.42, 0.04, 28]} />
              <meshStandardMaterial color={COAL} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.26, 0]}>
              <cylinderGeometry args={[0.26, 0.28, 0.5, 28]} />
              <meshStandardMaterial color={COAL} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.07, 0]}>
              <cylinderGeometry args={[0.285, 0.285, 0.09, 28]} />
              <meshStandardMaterial color={SCARF} roughness={0.6} />
            </mesh>
            {[-0.05, 0.05].map((x) => (
              <mesh key={x} position={[0.12 + x, 0.1, 0.25]} rotation={[0, 0, x * 8]} scale={[1, 0.45, 0.2]}>
                <sphereGeometry args={[0.07, 8, 6]} />
                <meshStandardMaterial color="#1f5a3b" roughness={0.6} />
              </mesh>
            ))}
            <mesh position={[0.12, 0.12, 0.28]}>
              <sphereGeometry args={[0.03, 8, 6]} />
              <meshStandardMaterial color="#d11f2f" roughness={0.4} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
})

const UP = new THREE.Vector3(0, 1, 0)

/** A thin twig arm with two little fingers at the end. */
function Twig({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const dir = b.clone().sub(a)
  const length = dir.length()
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  return (
    <group position={a} quaternion={q}>
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[0.025, 0.035, length, 6]} />
        <meshStandardMaterial color="#4a2e1c" roughness={0.9} />
      </mesh>
      {[-0.5, 0.5].map((r) => (
        <mesh key={r} position={[Math.sin(r) * 0.09, length + Math.cos(r) * 0.09 - 0.02, 0]} rotation={[0, 0, -r]}>
          <cylinderGeometry args={[0.014, 0.02, 0.2, 5]} />
          <meshStandardMaterial color="#4a2e1c" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
