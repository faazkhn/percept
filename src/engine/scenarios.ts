// The five benchmark scenarios (SPEC §9).

import { v3 } from './geometry'
import { addPillar, flatRoom, type Room, type RoomOptions } from './room'
import type { Slide } from './slide'
import { biologySlide, csSlide, economicsSlide, physicsSlide } from './slides'

export interface Scenario {
  id: string
  name: string
  blurb: string
  room: Room
  slide: Slide
}

// A typical teaching room: tall projection screen mounted high so the back can see over heads,
// which also means the front row looks steeply up at its top band.
const HALL: Partial<RoomOptions> = { screenWidthM: 5, screenBottomM: 1.8, frontRowZM: 2.8 }

function pillarHall(): Scenario {
  const room = flatRoom(12, 10, { ...HALL, name: 'The pillar hall' })
  addPillar(room, 'pillar-1', -1.3, 2.8 + 3 * 0.95, 0.35)
  return {
    id: 'pillar-hall',
    name: 'The pillar hall',
    blurb: 'Flat room, 12 rows × 10 seats, with a structural pillar in row 4, left of centre. Physics slide with the key equation low on the slide.',
    room,
    slide: physicsSlide,
  }
}

function glare(): Scenario {
  const room = flatRoom(10, 10, { ...HALL, name: '2 pm glare' })
  room.timeOfDay = 14
  room.headingDeg = 160
  room.windows.push(
    { id: 'win-1', wall: 'right', zMinM: 0.3, zMaxM: 4.5, yMinM: 1.0, yMaxM: 4.2, hasBlinds: true, blindsDown: false },
    { id: 'win-2', wall: 'right', zMinM: 5.5, zMaxM: 9.5, yMinM: 1.0, yMaxM: 4.2, hasBlinds: true, blindsDown: false },
  )
  return {
    id: 'glare',
    name: '2 pm glare',
    blurb: 'West-facing windows, low winter sun at 14:00, light theme. Biology slide whose labels sit in the sunlit patch.',
    room,
    slide: biologySlide,
  }
}

function noisyAc(): Scenario {
  const room = flatRoom(10, 10, { ...HALL, name: 'Noisy AC' })
  room.rt60S = 1.1
  room.talker.hasMic = false
  room.talker.levelDbAt1m = 62
  room.noise.push({ id: 'ac', label: 'air-conditioning unit', position: v3(3.8, 2.6, room.depthM - 0.4), levelDbAt1m: 68, on: true })
  return {
    id: 'noisy-ac',
    name: 'Noisy AC',
    blurb: 'A loud AC unit at the back right, a quiet lecturer with no mic, reverberant room. Algorithm slide whose key point is spoken.',
    room,
    slide: csSlide,
  }
}

function fullHouse(): Scenario {
  const room = flatRoom(14, 8, { ...HALL, name: 'Flat room, full house' })
  return {
    id: 'full-house',
    name: 'Flat room, full house',
    blurb: '14 rows × 8 seats on a flat floor: every head blocks the bottom third of the screen. Economics chart with the conclusion at the bottom.',
    room,
    slide: economicsSlide,
  }
}

function impossible(): Scenario {
  const room = flatRoom(12, 10, { ...HALL, name: 'Impossible corner' })
  const back = room.seats.filter((s) => s.row >= 11 && s.col <= 2)
  const cx = back.reduce((a, s) => a + s.eye.x, 0) / back.length
  // Pillar on the line between the screen centre and the back-left corner seats.
  const z = 2.8 + 6 * 0.95
  const t = z / back[0].eye.z
  addPillar(room, 'pillar-1', cx * t, z, 0.9)
  room.talker.hasMic = false
  room.talker.levelDbAt1m = 62
  room.rt60S = 1.1
  room.noise.push({ id: 'ac', label: 'air-conditioning unit', position: v3(cx - 0.6, 2.4, room.depthM - 0.3), levelDbAt1m: 72, on: true })
  return {
    id: 'impossible',
    name: 'Impossible corner',
    blurb: 'A pillar sits directly between the screen and the back-left corner, with a loud AC beside those seats. Percept must say what it cannot fix.',
    room,
    slide: physicsSlide,
  }
}

export const SCENARIOS: (() => Scenario)[] = [pillarHall, glare, noisyAc, fullHouse, impossible]
export const loadScenarios = (): Scenario[] => SCENARIOS.map((f) => f())
