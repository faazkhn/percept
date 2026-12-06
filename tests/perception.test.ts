import { describe, expect, test } from 'vitest'
import { sti, speechAt } from '@/engine/acoustics'
import { v3, visualAngleArcmin, segmentHitsBox, segmentHitsSphere } from '@/engine/geometry'
import {
  evaluateLayout,
  prepareRoom,
  visualAvailability,
  GLARE_CONE_DEG,
  screenPoint,
  sunDirection,
} from '@/engine/perception'
import { flatRoom, pillar, rakedHall, type Room } from '@/engine/room'
import { layoutOf, type SlideElement } from '@/engine/slide'
import { SAMPLE_SLIDES, physicsSlide } from '@/engine/slides'

const el = (over: Partial<SlideElement> = {}): SlideElement => ({
  id: 'e',
  kind: 'body',
  content: 'x',
  box: { x: 0.4, y: 0.3, w: 0.2, h: 0.1 },
  fontFrac: 0.02,
  importance: 3,
  ...over,
})

/** A room with one seat at a given distance straight in front of the screen centre. */
function singleSeatRoom(distM: number): Room {
  const r = flatRoom(1, 1, { frontRowZM: distM })
  r.seats[0].eye = v3(0, r.screen.center.y, distM)
  return r
}

describe('geometry', () => {
  test('visual angle', () => {
    expect(visualAngleArcmin(0.01, 1)).toBeCloseTo(34.4, 0)
  })
  test('segment–box and segment–sphere', () => {
    expect(segmentHitsBox(v3(0, 0, 5), v3(0, 0, -5), v3(-1, -1, 2), v3(1, 1, 3), 1)).toBe(true)
    expect(segmentHitsBox(v3(3, 0, 5), v3(0, 0, -5), v3(-1, -1, 2), v3(1, 1, 3), 1)).toBe(false)
    expect(segmentHitsSphere(v3(0, 0, 5), v3(0, 0, -5), v3(0, 0.05, 2), 0.1, 1)).toBe(true)
    expect(segmentHitsSphere(v3(0, 0, 5), v3(0, 0, -5), v3(0, 0.5, 2), 0.1, 1)).toBe(false)
  })
})

describe('legibility (SPEC §6.1)', () => {
  test('2 cm cap height at 3 m is legible; at 15 m it is not', () => {
    for (const [d, expectLegible] of [
      [3, true],
      [15, false],
    ] as const) {
      const room = singleSeatRoom(d)
      // fontFrac chosen so cap height on the screen is exactly 2 cm
      const e = el({ fontFrac: 0.02 / room.screen.heightM })
      const r = visualAvailability(prepareRoom(room), 0, e, 'highContrast')
      if (expectLegible) expect(r.legibility).toBe(1)
      else expect(r.legibility).toBe(0)
    }
  })
  test('equations need a larger visual angle than body text', () => {
    const room = singleSeatRoom(10)
    const pr = prepareRoom(room)
    const body = visualAvailability(pr, 0, el({ fontFrac: 0.025 }), 'light')
    const eq = visualAvailability(pr, 0, el({ kind: 'equation', fontFrac: 0.025 }), 'light')
    expect(eq.legibility).toBeLessThan(body.legibility)
  })
})

describe('sightlines (SPEC §6.2)', () => {
  test('a pillar between eye and element gives visibleFraction 0', () => {
    const room = singleSeatRoom(10)
    room.occluders.push(pillar('p', 0, 5, room, 2))
    const r = visualAvailability(prepareRoom(room), 0, el(), 'light')
    expect(r.visible).toBe(0)
    expect(r.a).toBe(0)
  })
  test('a raked room blocks less of the bottom third than a flat room', () => {
    const bottom = el({ box: { x: 0.1, y: 0.7, w: 0.8, h: 0.25 } })
    const meanVisible = (room: Room) => {
      const pr = prepareRoom(room)
      const rear = room.seats.map((s, i) => [s, i] as const).filter(([s]) => s.row >= 8)
      return rear.reduce((acc, [, i]) => acc + visualAvailability(pr, i, bottom, 'light').visible, 0) / rear.length
    }
    const flat = meanVisible(flatRoom(12, 10))
    const raked = meanVisible(rakedHall(12, 10, 0.25))
    expect(flat).toBeLessThan(0.75)
    expect(raked).toBeGreaterThan(flat + 0.15)
  })
})

describe('glare (SPEC §6.3)', () => {
  test('the glare hotspot affects only seats near the reflected ray', () => {
    const room = flatRoom(10, 12)
    room.windows.push({ id: 'w', wall: 'right', zMinM: 0.5, zMaxM: 6, yMinM: 0.9, yMaxM: 3.6, hasBlinds: true, blindsDown: false })
    room.timeOfDay = 16
    const pr = prepareRoom(room)
    const sun = sunDirection(room)!
    const whole = el({ box: { x: 0.05, y: 0.05, w: 0.9, h: 0.9 } })
    const glared = room.seats.map((_, i) => visualAvailability(pr, i, whole, 'light').glare < 1)
    const n = glared.filter(Boolean).length
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThan(room.seats.length / 2)
    // Every glared seat sees some screen point within the cone around the reflected ray.
    const refl = v3(sun.x, sun.y, -sun.z)
    room.seats.forEach((s, i) => {
      if (!glared[i]) return
      let minDeg = 180
      for (let u = 0.05; u <= 0.95; u += 0.05)
        for (let v = 0.05; v <= 0.95; v += 0.05) {
          const p = screenPoint(room, u, v)
          const d = v3(s.eye.x - p.x, s.eye.y - p.y, s.eye.z - p.z)
          const c = (d.x * refl.x + d.y * refl.y + d.z * refl.z) / Math.hypot(d.x, d.y, d.z)
          minDeg = Math.min(minDeg, (Math.acos(c) * 180) / Math.PI)
        }
      expect(minDeg).toBeLessThanOrEqual(GLARE_CONE_DEG + 1)
    })
  })
  test('closing the blinds removes glare', () => {
    const room = flatRoom(10, 12)
    room.windows.push({ id: 'w', wall: 'right', zMinM: 0.5, zMaxM: 6, yMinM: 0.9, yMaxM: 3.6, hasBlinds: true, blindsDown: true })
    room.timeOfDay = 16
    const pr = prepareRoom(room)
    const whole = el({ box: { x: 0.05, y: 0.05, w: 0.9, h: 0.9 } })
    expect(room.seats.every((_, i) => visualAvailability(pr, i, whole, 'light').glare === 1)).toBe(true)
  })
})

describe('speech (SPEC §6.5)', () => {
  test('STI drops when RT60 rises (monotonic)', () => {
    let prev = 1
    for (const rt of [0.3, 0.6, 0.9, 1.2, 1.8, 2.5]) {
      const s = sti(rt, 20)
      expect(s).toBeLessThan(prev)
      prev = s
    }
  })
  test('STI drops when SNR falls (monotonic)', () => {
    let prev = 1
    for (const snr of [30, 15, 9, 3, 0, -6, -12]) {
      const s = sti(0.8, snr)
      expect(s).toBeLessThanOrEqual(prev)
      prev = s
    }
    expect(sti(0.8, 30)).toBeGreaterThan(0.6)
    expect(sti(0.8, -12)).toBeLessThan(0.3)
  })
  test('a loud noise source lowers speech availability nearby', () => {
    const room = flatRoom(10, 10)
    const quiet = speechAt(room, room.seats.at(-1)!.eye)
    room.noise.push({ id: 'ac', label: 'AC', position: v3(3, 2.5, room.depthM - 0.5), levelDbAt1m: 70, on: true })
    const noisy = speechAt(room, room.seats.at(-1)!.eye)
    expect(noisy.sti).toBeLessThan(quiet.sti)
  })
})

describe('IDC', () => {
  test('IDC is 0..100 and the weighted mean of element availability', () => {
    const room = flatRoom(8, 8)
    const ev = evaluateLayout(prepareRoom(room), layoutOf(physicsSlide))
    for (const s of ev.seats) {
      expect(s.idc).toBeGreaterThanOrEqual(0)
      expect(s.idc).toBeLessThanOrEqual(100)
      const w = ev.weights.reduce((a, b) => a + b, 0)
      const manual = (100 * ev.elementIds.reduce((acc, id, i) => acc + ev.weights[i] * s.elements[id], 0)) / w
      expect(s.idc).toBeCloseTo(manual, 6)
    }
    expect(ev.worst).toBeLessThanOrEqual(ev.mean)
  })
  test('the back row gets less than the front row', () => {
    const room = flatRoom(12, 10)
    const ev = evaluateLayout(prepareRoom(room), layoutOf(physicsSlide))
    const rowMean = (r: number) => {
      const xs = ev.seats.filter((_, i) => room.seats[i].row === r).map((s) => s.idc)
      return xs.reduce((a, b) => a + b, 0) / xs.length
    }
    expect(rowMean(12)).toBeLessThan(rowMean(2))
  })
  test('120 seats × 10 elements evaluated in < 50 ms', () => {
    const room = flatRoom(12, 10)
    room.occluders.push(pillar('p', -1.5, 6, room))
    const slide = SAMPLE_SLIDES[2] // biology: 10 elements
    expect(slide.elements.length).toBe(10)
    const t0 = performance.now()
    evaluateLayout(prepareRoom(room), layoutOf(slide))
    const ms = performance.now() - t0
    console.log(`[bench] cold evaluate 120 seats × 10 elements: ${ms.toFixed(1)} ms`)
    expect(ms).toBeLessThan(50)
  })
})
