import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getIntroCameraPose, getLayoutMode, getMainCameraPose } from './cameraPoses'
import { useOpening } from './opening'
import { easeInOutCubic, useSceneTime } from './shared'

/**
 * Glides the camera from the opening sky shot down onto the tree, following the
 * opening timeline, then keeps a slow "breathing" drift (and a touch of mouse
 * parallax on desktop). `still` turns the drift off (paused / reduced motion).
 */
export function CameraRig({ still }: { still: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const time = useSceneTime()
  const opening = useOpening()
  const pointer = useRef(new THREE.Vector2())
  const smoothPointer = useRef(new THREE.Vector2())
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), [])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((_, delta) => {
    const mode = getLayoutMode(size.width, size.height)
    const main = getMainCameraPose(mode)
    const intro = getIntroCameraPose(mode)
    const dt = Math.min(delta, 1 / 20)

    const k = easeInOutCubic(opening.current.cam)

    tmp.pos.lerpVectors(intro.position, main.position, k)
    tmp.target.lerpVectors(intro.target, main.target, k)
    // A gentle crane: rise slightly mid-glide and drift sideways, so the move feels hand-held, not linear.
    tmp.pos.y += Math.sin(Math.PI * k) * 1.4
    tmp.pos.x += Math.sin(Math.PI * k) * 1.6
    const fov = THREE.MathUtils.lerp(intro.fov, main.fov, k)

    if (!still) {
      const t = time.current
      smoothPointer.current.lerp(pointer.current, 1 - Math.exp(-dt * 2))
      tmp.pos.x += Math.sin(t * 0.11) * 0.55 + smoothPointer.current.x * 0.9
      tmp.pos.y += Math.sin(t * 0.07 + 1) * 0.22 - smoothPointer.current.y * 0.35
      tmp.target.x += Math.sin(t * 0.09) * 0.15
    }

    camera.position.copy(tmp.pos)
    camera.lookAt(tmp.target)
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }, -5) // before the sleigh, which places itself relative to this frame's camera

  return null
}
