// Per-seat, per-element availability (SPEC §6) and IDC.

import { speechAt, type SpeechAtSeat } from './acoustics'
import {
  DEG,
  RAD,
  angleBetweenDeg,
  clamp01,
  ramp,
  reflect,
  segmentHitsBox,
  segmentHitsSphere,
  sub,
  v3,
  visualAngleArcmin,
  type Vec3,
} from './geometry'
import { headCentre, type Room, type Seat } from './room'
import { isContent, isVisual, type Box, type Layout, type SlideElement, type Theme } from './slide'

// ---------- thresholds (SPEC §6.1–6.4) ----------
export const LEGIBLE_FLOOR_ARCMIN = 10
export const LEGIBLE_FULL_ARCMIN = 20
export const EQUATION_STRICTNESS = 1.25
export const CR_FULL = 7
export const CR_ZERO = 1.5
export const GLARE_CONE_DEG = 12
export const GLARE_FACTOR = 0.3
export const H_ANGLE_FALLOFF_START = 45
export const H_ANGLE_ZERO = 60
export const V_ANGLE_FALLOFF_START = 35
export const V_ANGLE_ZERO = 50

/** Text and background luminance of each theme, as fractions of the screen's white level. */
export const THEME_LUMINANCE: Record<Theme, { text: number; bg: number }> = {
  light: { text: 0.12, bg: 1.0 }, // dark-grey text on white
  dark: { text: 0.85, bg: 0.1 }, // light text on a dark-grey background
  highContrast: { text: 1.0, bg: 0.02 }, // white on projector black
}

// ---------- sun and ambient light ----------

/** Unit direction sunlight travels (from the sun into the room), or null when the sun is down. */
export function sunDirection(room: Room): Vec3 | null {
  const t = room.timeOfDay
  // Winter sun at mid-latitude: peaks at 35° at noon (simplified, no latitude/date model)
  const elevDeg = 35 * Math.sin((Math.PI * (t - 6)) / 12)
  if (elevDeg <= 0) return null
  const azDeg = 90 + (t - 6) * 15 // east at 06:00, south at 12:00, west at 18:00
  const rel = (azDeg - room.headingDeg) * RAD
  const el = elevDeg * RAD
  // Position of the sun in room coordinates; sunlight travels the opposite way.
  return v3(-Math.cos(el) * Math.sin(rel), -Math.sin(el), -Math.cos(el) * Math.cos(rel))
}

/** Vertical illuminance on the screen from lights and windows (lux). */
export function ambientLuxOnScreen(room: Room): number {
  let lux = 0
  for (const l of room.lights) if (l.on) lux += l.luxOnScreen
  const sun = sunDirection(room)
  for (const w of room.windows) {
    // Diffuse sky light through the window, plus more when the sun shines in.
    const outward = w.wall === 'right' ? v3(1, 0, 0) : v3(-1, 0, 0)
    const sunFacing = sun ? clamp01(-(sun.x * outward.x)) : 0
    const elevation = sun ? clamp01(-sun.y * 2) : 0
    const area = (w.zMaxM - w.zMinM) * (w.yMaxM - w.yMinM)
    const areaFactor = Math.min(1.5, area / 6)
    const blinds = w.blindsDown ? 0.1 : 1
    lux += room.daylightLux * areaFactor * (0.35 * elevation + 0.65 * sunFacing) * blinds
  }
  return lux
}

/** Contrast ratio of text against its background under ambient light (SPEC §6.3). */
export function contrastRatio(room: Room, theme: Theme, ambientLux: number): number {
  // +0.5 nit keeps a pitch-dark room finite (projector black level is never 0)
  const La = (ambientLux * room.screen.reflectance) / Math.PI + 0.5
  const { text, bg } = THEME_LUMINANCE[theme]
  const L = room.screen.luminanceNits
  const hi = Math.max(text, bg) * L
  const lo = Math.min(text, bg) * L
  return (hi + La) / (lo + La)
}

/** 1 at CR ≥ 7, 0 at CR ≤ 1.5, log-linear between. */
export const contrastFactor = (cr: number): number =>
  clamp01(Math.log(cr / CR_ZERO) / Math.log(CR_FULL / CR_ZERO))

// ---------- screen geometry ----------

export function screenPoint(room: Room, u: number, v: number): Vec3 {
  const s = room.screen
  return v3(s.center.x + (u - 0.5) * s.widthM, s.center.y + (0.5 - v) * s.heightM, s.center.z)
}

export const SAMPLE_OFFSETS = [1 / 6, 3 / 6, 5 / 6]

export function samplePoints(box: Box): [number, number][] {
  const pts: [number, number][] = []
  for (const fy of SAMPLE_OFFSETS) for (const fx of SAMPLE_OFFSETS) pts.push([box.x + fx * box.w, box.y + fy * box.h])
  return pts
}

/** Is the sunlit patch on this screen point? Trace back towards the sun to the window wall. */
function sunlit(room: Room, p: Vec3, sun: Vec3 | null): boolean {
  if (!sun || sun.z >= 0) return false
  for (const w of room.windows) {
    if (w.blindsDown) continue
    const wallX = w.wall === 'right' ? room.widthM / 2 : -room.widthM / 2
    const dx = -sun.x
    if (Math.abs(dx) < 1e-9 || Math.sign(wallX - p.x) !== Math.sign(dx)) continue
    const t = (wallX - p.x) / dx
    const y = p.y - sun.y * t
    const z = p.z - sun.z * t
    if (y >= w.yMinM && y <= w.yMaxM && z >= w.zMinM && z <= w.zMaxM) return true
  }
  return false
}

// ---------- sightline cache ----------

/**
 * Sightline results depend only on seat + occluder geometry, so the optimiser re-uses
 * them across thousands of layouts. Keyed on a 1 cm screen grid.
 */
export class SightCache {
  private readonly map = new Map<number, boolean>()
  constructor(readonly geometryKey: string) {}
  get(seatIdx: number, u: number, v: number, compute: () => boolean): boolean {
    const key = seatIdx * 1e8 + Math.round(u * 1000) * 1e4 + Math.round(v * 1000)
    let hit = this.map.get(key)
    if (hit === undefined) {
      hit = compute()
      this.map.set(key, hit)
    }
    return hit
  }
  get size(): number {
    return this.map.size
  }
}

// shortcut: keys on seat count + first/last eye, which identifies builder-made rooms; hash every seat if custom seat editing is added
export const geometryKey = (room: Room): string =>
  JSON.stringify([room.screen.center, room.screen.widthM, room.screen.heightM, room.seats.length, room.seats[0]?.eye, room.seats.at(-1)?.eye, room.occluders])

// ---------- prepared room ----------

export interface PreparedRoom {
  room: Room
  sun: Vec3 | null
  ambientLux: number
  speech: SpeechAtSeat[]
  cache: SightCache
  /** Memoised element columns (see elementColumn). */
  columns: Map<string, Float64Array>
  /** Seats sorted by distance to the screen, used to cull head occluders. */
  headsByZ: { z: number; idx: number; centre: Vec3; r: number }[]
}

export function prepareRoom(room: Room, cache?: SightCache): PreparedRoom {
  const key = geometryKey(room)
  return {
    room,
    sun: sunDirection(room),
    ambientLux: ambientLuxOnScreen(room),
    speech: room.seats.map((s) => speechAt(room, s.eye)),
    cache: cache && cache.geometryKey === key ? cache : new SightCache(key),
    columns: new Map(),
    headsByZ: room.seats
      .map((s, idx) => ({ z: s.eye.z, idx, centre: headCentre(s), r: s.headRadiusM }))
      .sort((a, b) => a.z - b.z),
  }
}

function blocked(pr: PreparedRoom, seatIdx: number, target: Vec3): boolean {
  const eye = pr.room.seats[seatIdx].eye
  const dir = sub(target, eye)
  for (const o of pr.room.occluders) if (segmentHitsBox(eye, dir, o.min, o.max, 1)) return true
  // Only heads between the screen and this eye can block.
  for (const h of pr.headsByZ) {
    if (h.z >= eye.z - 0.05) break
    if (h.idx === seatIdx) continue
    // Ray x,y at the head's depth; cheap reject before the exact test.
    const t = (h.centre.z - eye.z) / dir.z
    if (t <= 0 || t >= 1) continue
    const px = eye.x + dir.x * t
    const py = eye.y + dir.y * t
    if (Math.abs(px - h.centre.x) > h.r + 0.05 || Math.abs(py - h.centre.y) > h.r + 0.05) continue
    if (segmentHitsSphere(eye, dir, h.centre, h.r, 1)) return true
  }
  return false
}

// ---------- availability ----------

export interface ElementAvailability {
  a: number
  legibility: number
  visible: number
  contrast: number
  angle: number
  glare: number // mean glare multiplier over sample points (1 = none)
  arcmin: number
}

const NONE: ElementAvailability = { a: 0, legibility: 0, visible: 0, contrast: 0, angle: 0, glare: 1, arcmin: 0 }

export function visualAvailability(pr: PreparedRoom, seatIdx: number, e: SlideElement, theme: Theme): ElementAvailability {
  if (!isVisual(e)) return NONE
  const { room } = pr
  const seat: Seat = room.seats[seatIdx]
  const eye = seat.eye
  const cu = e.box.x + e.box.w / 2
  const cv = e.box.y + e.box.h / 2
  const centre = screenPoint(room, cu, cv)
  const toEye = sub(eye, centre)

  // §6.4 viewing angle
  const hDeg = Math.abs(Math.atan2(toEye.x, toEye.z)) * DEG
  const horizDist = Math.hypot(toEye.x, toEye.z)
  const vDeg = Math.atan2(centre.y - eye.y, horizDist) * DEG // positive = looking up
  const hFactor = 1 - ramp(hDeg, H_ANGLE_FALLOFF_START, H_ANGLE_ZERO)
  const vFactor = 1 - ramp(vDeg, V_ANGLE_FALLOFF_START, V_ANGLE_ZERO)
  const angle = hFactor * vFactor

  // §6.1 legibility from visual angle, with horizontal foreshortening
  const capM = e.fontFrac * room.screen.heightM * Math.cos(hDeg * RAD)
  const dist = Math.hypot(toEye.x, toEye.y, toEye.z)
  const arcmin = visualAngleArcmin(capM, dist)
  const strict = e.kind === 'equation' ? EQUATION_STRICTNESS : 1
  const legibility = ramp(arcmin, LEGIBLE_FLOOR_ARCMIN * strict, LEGIBLE_FULL_ARCMIN * strict)

  // §6.3 contrast
  const contrast = contrastFactor(contrastRatio(room, theme, pr.ambientLux))

  // §6.2 sightlines + §6.3 glare hotspot, per sample point
  const reflected = pr.sun ? reflect(pr.sun, room.screen.normal) : null
  let visibleN = 0
  let glareSum = 0
  for (const [u, v] of samplePoints(e.box)) {
    const p = screenPoint(room, u, v)
    const isBlocked = pr.cache.get(seatIdx, u, v, () => blocked(pr, seatIdx, p))
    if (isBlocked) continue
    visibleN++
    let g = 1
    if (reflected && sunlit(room, p, pr.sun) && angleBetweenDeg(sub(eye, p), reflected) <= GLARE_CONE_DEG) g = GLARE_FACTOR
    glareSum += g
  }
  const visible = visibleN / 9
  // Glare acts on the visible part: average multiplier over visible points.
  const glare = visibleN ? glareSum / visibleN : 1
  const a = legibility * visible * contrast * angle * glare
  return { a, legibility, visible, contrast, angle, glare, arcmin }
}

// ---------- IDC ----------

export interface SeatResult {
  seatId: string
  idc: number // 0..100
  /** availability per content element id (best frame) */
  elements: Record<string, number>
  sti: number
  speechViaCaptions: boolean
}

export interface Evaluation {
  seats: SeatResult[]
  /** content element ids in order with their weights */
  elementIds: string[]
  weights: number[]
  worst: number
  mean: number
}

/** Full per-element breakdown for one seat (inspector + POV). */
export function inspectSeat(pr: PreparedRoom, layout: Layout, seatIdx: number) {
  return layout.frames.map((frame) =>
    frame.map((e) => ({
      element: e,
      ...(e.kind === 'speech'
        ? { ...NONE, a: pr.speech[seatIdx].availability }
        : visualAvailability(pr, seatIdx, e, layout.theme)),
    })),
  )
}

/** Availability of one visual element at every seat, memoised per prepared room. */
export function elementColumn(pr: PreparedRoom, e: SlideElement, theme: Theme): Float64Array {
  const b = e.box
  const key = `${e.kind}|${b.x.toFixed(4)},${b.y.toFixed(4)},${b.w.toFixed(4)},${b.h.toFixed(4)}|${e.fontFrac.toFixed(5)}|${theme}`
  let col = pr.columns.get(key)
  if (!col) {
    col = new Float64Array(pr.room.seats.length)
    for (let si = 0; si < col.length; si++) col[si] = visualAvailability(pr, si, e, theme).a
    pr.columns.set(key, col)
  }
  return col
}

/** Per seat × content element availability (best frame), plus caption-recovered speech. */
export function availabilityMatrix(pr: PreparedRoom, layout: Layout) {
  const content = new Map<string, SlideElement>()
  for (const f of layout.frames) for (const e of f) if (isContent(e) && !content.has(e.id)) content.set(e.id, e)
  const elementIds = [...content.keys()]
  const n = pr.room.seats.length
  const best = elementIds.map(() => new Float64Array(n))
  const index = new Map(elementIds.map((id, i) => [id, i]))
  const caption = new Float64Array(n)
  for (const frame of layout.frames) {
    for (const e of frame) {
      if (e.kind === 'speech') continue
      const col = elementColumn(pr, e, layout.theme)
      const target = e.kind === 'caption' ? caption : best[index.get(e.id)!]
      for (let si = 0; si < n; si++) if (col[si] > target[si]) target[si] = col[si]
    }
  }
  elementIds.forEach((id, i) => {
    if (content.get(id)!.kind !== 'speech') return
    for (let si = 0; si < n; si++) best[i][si] = Math.max(pr.speech[si].availability, caption[si])
  })
  return { elementIds, elements: elementIds.map((id) => content.get(id)!), best, caption }
}

/** Availability matrix + IDC for every seat. SPEC §6.6. */
export function evaluateLayout(pr: PreparedRoom, layout: Layout): Evaluation {
  const m = availabilityMatrix(pr, layout)
  const weights = m.elements.map((e) => e.importance)
  const wSum = weights.reduce((a, b) => a + b, 0) || 1
  const seats: SeatResult[] = pr.room.seats.map((seat, si) => {
    const elements: Record<string, number> = {}
    let num = 0
    m.elementIds.forEach((id, i) => {
      elements[id] = m.best[i][si]
      num += weights[i] * m.best[i][si]
    })
    const sp = pr.speech[si]
    return {
      seatId: seat.id,
      idc: (100 * num) / wSum,
      elements,
      sti: sp.sti,
      speechViaCaptions: m.caption[si] > sp.availability,
    }
  })
  const idcs = seats.map((s) => s.idc)
  return {
    seats,
    elementIds: m.elementIds,
    weights,
    worst: Math.min(...idcs),
    mean: idcs.reduce((a, b) => a + b, 0) / idcs.length,
  }
}

export const evaluate = (room: Room, layout: Layout): Evaluation => evaluateLayout(prepareRoom(room), layout)

/** Helper used by tests and the POV: centre of an element on the screen. */
export const elementCentre = (room: Room, e: SlideElement): Vec3 =>
  screenPoint(room, e.box.x + e.box.w / 2, e.box.y + e.box.h / 2)

export const _internal = { blocked, sunlit }
