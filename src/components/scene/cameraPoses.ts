import * as THREE from 'three'

export interface CameraPose {
  position: THREE.Vector3
  target: THREE.Vector3
  fov: number
}

/**
 * Layout modes shared by the 3D camera and the HTML layout. `wide` must match
 * the `wide:` Tailwind variant in index.css (aspect ≥ 5/4 and either ≥1024px wide
 * or <560px tall, i.e. desktops and phones held sideways).
 *  - wide:   content on the left, tree on the right
 *  - square: tablets / small laptops — stacked, centred
 *  - tall:   phones — stacked, centred, wider lens
 */
export type LayoutMode = 'wide' | 'square' | 'tall'

export function getLayoutMode(width: number, height: number): LayoutMode {
  const aspect = width / Math.max(1, height)
  if (aspect >= 1.25 && (width >= 1024 || height < 560)) return 'wide'
  if (aspect < 0.8) return 'tall'
  return 'square'
}

const poses: Record<LayoutMode, CameraPose> = {
  // Camera sits left of the tree and looks further left, so the tree lands in the right third.
  wide: { position: new THREE.Vector3(-3.2, 3.3, 20.5), target: new THREE.Vector3(-6.4, 4.55, 0), fov: 38 },
  square: { position: new THREE.Vector3(0, 3.0, 27), target: new THREE.Vector3(0, 4.3, 0), fov: 42 },
  tall: { position: new THREE.Vector3(0, 3.1, 27), target: new THREE.Vector3(0, 2.8, 0), fov: 56 },
}

export function getMainCameraPose(mode: LayoutMode): CameraPose {
  return poses[mode]
}

/** Opening shot: looking up into the starry sky, the treetop glowing at the bottom edge. */
export function getIntroCameraPose(mode: LayoutMode): CameraPose {
  const main = getMainCameraPose(mode)
  return {
    position: new THREE.Vector3(main.position.x * 0.3, 9.5, main.position.z + 12),
    target: new THREE.Vector3(main.target.x * 0.5, 20, -60),
    fov: main.fov + 4,
  }
}

/**
 * Where Santa flies, in normalised device coordinates of the main camera,
 * for progress u ∈ [0,1]. Each layout keeps him in open sky, clear of text.
 */
export function getFlightNdc(mode: LayoutMode, u: number, dir: number, lane: number, out: THREE.Vector2) {
  const span = 1.3
  const x = (-span + 2 * span * u) * dir
  const wave = Math.sin(u * Math.PI * 3) * 0.015
  let y: number
  if (mode === 'wide') {
    // High over the page, dipping towards the treetop on the right.
    const toward = dir > 0 ? u : 1 - u
    y = 0.74 + lane * 0.04 + Math.sin(Math.PI * u) * 0.08 - toward * toward * 0.22
  } else if (mode === 'tall') {
    // Phones: the band between the supporting text and the star.
    y = 0.4 + lane * 0.03 + Math.sin(Math.PI * u) * 0.06
  } else {
    y = 0.1 + lane * 0.04 + Math.sin(Math.PI * u) * 0.14
  }
  return out.set(x, y + wave)
}

/** Santa's on-screen width as a share of the visible sky width. */
export const SLEIGH_SCREEN_SHARE: Record<LayoutMode, number> = { wide: 0.17, square: 0.22, tall: 0.34 }

/** Moon placement in NDC of the main camera: open sky away from the headline. */
export function getMoonNdc(mode: LayoutMode): [number, number] {
  if (mode === 'wide') return [0.08, 0.6]
  if (mode === 'tall') return [0.55, 0.22]
  return [-0.62, 0.3]
}

/** A throwaway camera matching the main pose — used to place things in screen space. */
export function configurePoseCamera(camera: THREE.PerspectiveCamera, mode: LayoutMode, aspect: number) {
  const pose = getMainCameraPose(mode)
  camera.fov = pose.fov
  camera.aspect = aspect
  camera.near = 0.1
  camera.far = 1000
  camera.position.copy(pose.position)
  camera.lookAt(pose.target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}

/** World point at `distance` from the main camera along the ray through an NDC point. */
export function ndcToWorld(camera: THREE.PerspectiveCamera, x: number, y: number, distance: number, out: THREE.Vector3) {
  out.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
  return out.multiplyScalar(distance).add(camera.position)
}
