// Pure vector maths. Units: metres, degrees, arcminutes.

export interface Vec3 {
  x: number
  y: number
  z: number
}

export const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z })
export const add = (a: Vec3, b: Vec3): Vec3 => v3(a.x + b.x, a.y + b.y, a.z + b.z)
export const sub = (a: Vec3, b: Vec3): Vec3 => v3(a.x - b.x, a.y - b.y, a.z - b.z)
export const scale = (a: Vec3, s: number): Vec3 => v3(a.x * s, a.y * s, a.z * s)
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const len = (a: Vec3): number => Math.sqrt(dot(a, a))
export const norm = (a: Vec3): Vec3 => {
  const l = len(a)
  return l === 0 ? v3(0, 0, 0) : scale(a, 1 / l)
}

export const RAD = Math.PI / 180
export const DEG = 180 / Math.PI

/** Angle between two vectors in degrees. */
export function angleBetweenDeg(a: Vec3, b: Vec3): number {
  const la = len(a)
  const lb = len(b)
  if (la === 0 || lb === 0) return 0
  const c = Math.min(1, Math.max(-1, dot(a, b) / (la * lb)))
  return Math.acos(c) * DEG
}

/** Reflect direction d about a unit normal n. */
export const reflect = (d: Vec3, n: Vec3): Vec3 => sub(d, scale(n, 2 * dot(d, n)))

/** Visual angle (arcmin) subtended by an object of size sizeM at distance distM. */
export function visualAngleArcmin(sizeM: number, distM: number): number {
  if (distM <= 0) return Infinity
  return 2 * Math.atan(sizeM / (2 * distM)) * DEG * 60
}

/**
 * Does the segment origin + t·dir, t in (0, tMax), hit the axis-aligned box?
 * dir need not be normalised; tMax is in units of dir.
 */
export function segmentHitsBox(origin: Vec3, dir: Vec3, min: Vec3, max: Vec3, tMax: number): boolean {
  let t0 = 1e-6
  let t1 = tMax
  const o = [origin.x, origin.y, origin.z]
  const d = [dir.x, dir.y, dir.z]
  const lo = [min.x, min.y, min.z]
  const hi = [max.x, max.y, max.z]
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-12) {
      if (o[i] < lo[i] || o[i] > hi[i]) return false
      continue
    }
    const inv = 1 / d[i]
    let ta = (lo[i] - o[i]) * inv
    let tb = (hi[i] - o[i]) * inv
    if (ta > tb) [ta, tb] = [tb, ta]
    if (ta > t0) t0 = ta
    if (tb < t1) t1 = tb
    if (t0 > t1) return false
  }
  return true
}

/** Does the segment origin + t·dir, t in (0, tMax), pass within r of centre? */
export function segmentHitsSphere(origin: Vec3, dir: Vec3, centre: Vec3, r: number, tMax: number): boolean {
  const oc = sub(centre, origin)
  const dd = dot(dir, dir)
  if (dd === 0) return false
  const t = Math.min(tMax, Math.max(1e-6, dot(oc, dir) / dd))
  const closest = sub(oc, scale(dir, t))
  return dot(closest, closest) <= r * r
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

/** 0 at lo, 1 at hi, linear between (works for lo > hi too). */
export const ramp = (x: number, lo: number, hi: number): number => clamp01((x - lo) / (hi - lo))
