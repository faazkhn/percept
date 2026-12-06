// "Through this seat's eyes": what blocks and washes out the screen from one seat,
// expressed in slide coordinates (u right, v down, 0..1) for the POV renderer.

import { angleBetweenDeg, reflect, sub, v3, type Vec3 } from './geometry'
import { GLARE_CONE_DEG, _internal, screenPoint, sunDirection } from './perception'
import { headCentre, type Room } from './room'

export interface Silhouette {
  kind: 'pillar' | 'person' | 'lectern' | 'box' | 'head'
  /** Polygon (u, v) for boxes; circle centre + radius (in u units, aspect-corrected) for heads. */
  points?: [number, number][]
  circle?: { u: number; v: number; ru: number; rv: number }
}

function toSlide(room: Room, p: Vec3): [number, number] {
  const s = room.screen
  return [(p.x - s.center.x) / s.widthM + 0.5, 0.5 - (p.y - s.center.y) / s.heightM]
}

/** Project a point onto the screen plane (z = screen z) along the ray from the eye. */
function project(eye: Vec3, p: Vec3, screenZ: number): Vec3 | null {
  const dz = eye.z - p.z
  if (dz <= 1e-6) return null // behind or level with the eye
  const t = (eye.z - screenZ) / dz
  return v3(eye.x + (p.x - eye.x) * t, eye.y + (p.y - eye.y) * t, screenZ)
}

function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: [number, number][] = []
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  const upper: [number, number][] = []
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

export function silhouettes(room: Room, seatIdx: number): Silhouette[] {
  const seat = room.seats[seatIdx]
  const eye = seat.eye
  const z0 = room.screen.center.z
  const out: Silhouette[] = []
  for (const o of room.occluders) {
    if (o.min.z >= eye.z) continue
    const corners: [number, number][] = []
    for (const x of [o.min.x, o.max.x])
      for (const y of [o.min.y, o.max.y])
        for (const z of [o.min.z, Math.min(o.max.z, eye.z - 0.01)]) {
          const p = project(eye, v3(x, y, z), z0)
          if (p) corners.push(toSlide(room, p))
        }
    if (corners.length >= 3) out.push({ kind: o.kind, points: hull(corners) })
  }
  for (let i = 0; i < room.seats.length; i++) {
    const s = room.seats[i]
    if (i === seatIdx || s.eye.z >= eye.z - 0.05) continue
    const c = headCentre(s)
    const p = project(eye, c, z0)
    if (!p) continue
    const scale = (eye.z - z0) / (eye.z - c.z)
    const r = s.headRadiusM * scale
    const [u, v] = toSlide(room, p)
    const ru = r / room.screen.widthM
    const rv = r / room.screen.heightM
    if (u + ru < 0 || u - ru > 1 || v + rv < 0 || v - rv > 1) continue
    out.push({ kind: 'head', circle: { u, v, ru, rv } })
  }
  return out
}

/** Grid of glare multipliers (1 = none) over the screen for one seat; rows top→bottom. */
export function glareGrid(room: Room, seatIdx: number, cols = 16, rows = 9): number[][] {
  const sun = sunDirection(room)
  const eye = room.seats[seatIdx].eye
  const grid: number[][] = []
  const refl = sun ? reflect(sun, room.screen.normal) : null
  for (let r = 0; r < rows; r++) {
    const row: number[] = []
    for (let c = 0; c < cols; c++) {
      const p = screenPoint(room, (c + 0.5) / cols, (r + 0.5) / rows)
      const g = refl && _internal.sunlit(room, p, sun) && angleBetweenDeg(sub(eye, p), refl) <= GLARE_CONE_DEG ? 1 : 0
      row.push(g)
    }
    grid.push(row)
  }
  return grid
}
