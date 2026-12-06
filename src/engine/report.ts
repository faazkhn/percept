// Impossible report (SPEC §8): which seats stay below target, what they still lose, why,
// and which physical change would help. Every suggestion is re-checked with the engine.

import { availabilityMatrix, evaluateLayout, prepareRoom, screenPoint, visualAvailability, type PreparedRoom } from './perception'
import { segmentHitsBox, v3 } from './geometry'
import type { Room } from './room'
import { ACCESSIBLE_THRESHOLD, type Layout } from './slide'

export interface LostElement {
  id: string
  kind: string
  availability: number
  reason: string
}

export interface SeatDiagnosis {
  seatId: string
  idc: number
  lost: LostElement[]
}

/** A physical change to the room. Serializable so the UI can apply it in the simulation. */
export type RoomChange =
  | { kind: 'mic' }
  | { kind: 'noiseOff'; id: string }
  | { kind: 'blinds' }
  | { kind: 'frontLights' }
  | { kind: 'screenX'; dx: number }
  | { kind: 'screenScale'; k: number }
  | { kind: 'emptySeats'; seatIds: string[] }

export function applyChange(r: Room, c: RoomChange): void {
  switch (c.kind) {
    case 'mic':
      r.talker.micOn = true
      break
    case 'noiseOff':
      r.noise.forEach((n) => n.id === c.id && (n.on = false))
      break
    case 'blinds':
      r.windows.forEach((w) => w.hasBlinds && (w.blindsDown = true))
      break
    case 'frontLights':
      r.lights.forEach((l) => l.zM < 3 && (l.on = false))
      break
    case 'screenX':
      r.screen.center.x += c.dx
      break
    case 'screenScale':
      r.screen.widthM *= c.k
      r.screen.heightM *= c.k
      break
    case 'emptySeats':
      r.seats = r.seats.filter((s) => !c.seatIds.includes(s.id))
      break
  }
}

export interface Suggestion {
  change: RoomChange
  text: string
  /** Worst-seat IDC if this change were made, checked with the engine. */
  worstAfter: number | null
  needsHumanAction: true
}

export interface ImpossibleReport {
  target: number
  seatsBelow: number
  seats: SeatDiagnosis[] // worst first
  suggestions: Suggestion[]
}

interface PlanLike {
  layout: Layout
  idc: number[]
  worst: number
}

/** Fraction of a 5×5 screen grid that fixed occluders (not heads) hide from a seat. */
export function occluderBlockedFraction(room: Room, seatIdx: number): number {
  const eye = room.seats[seatIdx].eye
  let n = 0
  let blocked = 0
  for (let u = 0.1; u < 1; u += 0.2)
    for (let v = 0.1; v < 1; v += 0.2) {
      n++
      const p = screenPoint(room, u, v)
      const dir = v3(p.x - eye.x, p.y - eye.y, p.z - eye.z)
      if (room.occluders.some((o) => segmentHitsBox(eye, dir, o.min, o.max, 1))) blocked++
    }
  return blocked / n
}

function reasonFor(pr: PreparedRoom, si: number, layout: Layout, id: string): string {
  const el = layout.frames.flat().find((e) => e.id === id)!
  if (el.kind === 'speech') {
    const sp = pr.speech[si]
    const hasCaptions = layout.frames.some((f) => f.some((e) => e.kind === 'caption'))
    return `speech STI ${sp.sti.toFixed(2)} (noise ${sp.noiseDb.toFixed(0)} dB, SNR ${sp.snrDb.toFixed(0)} dB)${hasCaptions ? ', and the captions are not readable from here' : ''}`
  }
  // Best frame's breakdown.
  const variants = layout.frames.flat().filter((e) => e.id === id)
  const a = variants
    .map((e) => visualAvailability(pr, si, e, layout.theme))
    .sort((x, y) => y.a - x.a)[0]
  const occ = occluderBlockedFraction(pr.room, si)
  if (a.visible < 0.5) return occ > 0.5 ? `a pillar blocks ${(occ * 100).toFixed(0)}% of the screen from this seat` : 'heads in front block it'
  if (a.angle < 0.5) return 'viewing angle too steep'
  if (a.glare < 0.6) return 'sun glare on the screen'
  if (a.legibility < 0.7) return `text subtends ${a.arcmin.toFixed(0)}′ (needs ≥ 20′)`
  if (a.contrast < 0.7) return 'too much ambient light on the screen'
  return 'combined small losses'
}

function worstWith(room: Room, layout: Layout): number {
  return evaluateLayout(prepareRoom(room), layout).worst
}

export function diagnose(pr: PreparedRoom, plan: PlanLike, target: number): ImpossibleReport {
  const room = pr.room
  const m = availabilityMatrix(pr, plan.layout)
  const order = plan.idc.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0])
  const below = order.filter(([v]) => v < target)
  const seats: SeatDiagnosis[] = below.slice(0, 12).map(([idc, si]) => ({
    seatId: room.seats[si].id,
    idc,
    lost: m.elementIds
      .map((id, i) => ({ id, i }))
      .filter(({ i }) => m.best[i][si] < ACCESSIBLE_THRESHOLD)
      .map(({ id, i }) => ({
        id,
        kind: m.elements[i].kind,
        availability: m.best[i][si],
        reason: reasonFor(pr, si, plan.layout, id),
      })),
  }))

  // Candidate physical changes, each checked with the engine on the compiled layout.
  const suggestions: Suggestion[] = []
  const tryChange = (text: string, change: RoomChange) => {
    const r: Room = structuredClone(room)
    applyChange(r, change)
    const after = worstWith(r, plan.layout)
    if (after > plan.worst + 0.5) suggestions.push({ change, text, worstAfter: after, needsHumanAction: true })
    return after > plan.worst + 0.5
  }
  const belowIdx = below.map(([, si]) => si)
  const pillarSeats = belowIdx.filter((si) => occluderBlockedFraction(room, si) > 0.3)
  if (pillarSeats.length) {
    for (const dx of [0.5, -0.5, 1, -1, 1.5, -1.5])
      if (tryChange(`Move the screen ${Math.abs(dx)} m ${dx > 0 ? 'right' : 'left'} (pillar sightlines)`, { kind: 'screenX', dx })) break
    const ids = pillarSeats.map((si) => room.seats[si].id)
    tryChange(`Leave ${ids.length} seat${ids.length > 1 ? 's' : ''} behind the pillar empty (${ids.slice(0, 4).join(', ')}${ids.length > 4 ? '…' : ''})`, { kind: 'emptySeats', seatIds: ids })
  }
  if (room.talker.hasMic && !room.talker.micOn) tryChange(`Turn the mic on (+${room.talker.micGainDb} dB)`, { kind: 'mic' })
  for (const n of room.noise) if (n.on) tryChange(`Turn off or move the ${n.label} (${n.levelDbAt1m} dB at 1 m)`, { kind: 'noiseOff', id: n.id })
  if (room.windows.some((w) => w.hasBlinds && !w.blindsDown)) tryChange('Close the window blinds', { kind: 'blinds' })
  if (room.lights.some((l) => l.on && l.zM < 3)) tryChange('Switch off the front row of lights', { kind: 'frontLights' })
  tryChange('Use a 25% larger screen', { kind: 'screenScale', k: 1.25 })
  suggestions.sort((a, b) => (b.worstAfter ?? 0) - (a.worstAfter ?? 0))
  return { target, seatsBelow: below.length, seats, suggestions }
}
