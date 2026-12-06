// Room model. Coordinates in metres: x across (screen centred on x = 0), y up,
// z away from the screen wall (screen on z = 0, facing +z, audience at z > 0).

import { v3, type Vec3 } from './geometry'

export interface Screen {
  center: Vec3
  widthM: number
  heightM: number
  normal: Vec3
  luminanceNits: number // white-level luminance of the projected image
  reflectance: number // diffuse reflectance of the screen surface (ambient wash-out)
}

export interface Seat {
  id: string
  row: number // 1 = front
  col: number // 1 = audience-left (x most negative)
  eye: Vec3
  headRadiusM: number
}

export type OccluderKind = 'pillar' | 'person' | 'lectern' | 'box'
export interface Occluder {
  id: string
  kind: OccluderKind
  min: Vec3
  max: Vec3
}

/** Window on a side wall (x = ±widthM/2). */
export interface RoomWindow {
  id: string
  wall: 'left' | 'right'
  zMinM: number
  zMaxM: number
  yMinM: number
  yMaxM: number
  hasBlinds: boolean
  blindsDown: boolean
}

export interface Light {
  id: string
  label: string
  zM: number // ceiling row position
  luxOnScreen: number // vertical illuminance this row adds on the screen when on
  on: boolean
}

export interface NoiseSource {
  id: string
  label: string
  position: Vec3
  levelDbAt1m: number
  on: boolean
}

export interface Talker {
  position: Vec3
  levelDbAt1m: number
  micGainDb: number // added when the mic is on
  micOn: boolean
  hasMic: boolean
}

export interface Room {
  name: string
  widthM: number
  depthM: number
  heightM: number
  screen: Screen
  seats: Seat[]
  occluders: Occluder[]
  windows: RoomWindow[]
  lights: Light[]
  noise: NoiseSource[]
  talker: Talker
  rt60S: number
  timeOfDay: number // hours, 8..18
  /** Compass heading (deg) of the +z axis; sets where the sun comes from. */
  headingDeg: number
  /** Clear-sky daylight illuminance a window adds to the screen with the blinds up. */
  daylightLux: number
}

export const SEAT_EYE_HEIGHT_M = 1.2
// Head breadth ~16 cm, crown ~13 cm above the eyes (adult anthropometry); SPEC §4 suggested r 0.1 @ +0.08, which hid too much.
export const HEAD_RADIUS_M = 0.08
export const HEAD_ABOVE_EYE_M = 0.05

export interface RoomOptions {
  rows: number
  cols: number
  risePerRowM?: number
  rowPitchM?: number
  seatPitchM?: number
  frontRowZM?: number
  screenWidthM?: number
  screenBottomM?: number
  aisleAfterCol?: number // centre aisle gap after this column
  name?: string
}

function buildSeats(o: Required<Omit<RoomOptions, 'name'>>): Seat[] {
  const seats: Seat[] = []
  const aisleM = o.aisleAfterCol > 0 ? 1.0 : 0
  const span = (o.cols - 0.5) * o.seatPitchM + aisleM
  for (let r = 1; r <= o.rows; r++) {
    for (let c = 1; c <= o.cols; c++) {
      // Alternate rows are offset by half a seat, as in most auditoria, so you look between heads.
      const stagger = r % 2 === 0 ? o.seatPitchM / 2 : 0
      const x = -span / 2 + (c - 1) * o.seatPitchM + stagger + (o.aisleAfterCol > 0 && c > o.aisleAfterCol ? aisleM : 0)
      const z = o.frontRowZM + (r - 1) * o.rowPitchM
      const y = SEAT_EYE_HEIGHT_M + (r - 1) * o.risePerRowM
      seats.push({ id: `R${r}-C${c}`, row: r, col: c, eye: v3(x, y, z), headRadiusM: HEAD_RADIUS_M })
    }
  }
  return seats
}

function baseRoom(o: RoomOptions): Room {
  const opts = {
    risePerRowM: 0,
    rowPitchM: 0.95,
    seatPitchM: 0.6,
    frontRowZM: 3.0,
    screenWidthM: 4.0,
    screenBottomM: 1.1,
    aisleAfterCol: 0,
    ...o,
  }
  const seats = buildSeats(opts)
  const screenH = (opts.screenWidthM * 9) / 16
  const lastRowZ = opts.frontRowZM + (opts.rows - 1) * opts.rowPitchM
  const xs = seats.map((s) => Math.abs(s.eye.x))
  const widthM = Math.max(opts.screenWidthM + 2, 2 * Math.max(...xs) + 2.4)
  const depthM = lastRowZ + 1.5
  const heightM = Math.max(3.2, opts.screenBottomM + screenH + 0.6, SEAT_EYE_HEIGHT_M + (opts.rows - 1) * opts.risePerRowM + 2.4)
  return {
    name: o.name ?? 'Room',
    widthM,
    depthM,
    heightM,
    screen: {
      center: v3(0, opts.screenBottomM + screenH / 2, 0),
      widthM: opts.screenWidthM,
      heightM: screenH,
      normal: v3(0, 0, 1),
      luminanceNits: 400,
      reflectance: 0.8,
    },
    seats,
    occluders: [],
    windows: [],
    lights: [
      { id: 'L-front', label: 'Front lights', zM: 1.5, luxOnScreen: 45, on: true },
      { id: 'L-mid', label: 'Middle lights', zM: depthM / 2, luxOnScreen: 30, on: true },
      { id: 'L-back', label: 'Back lights', zM: depthM - 1, luxOnScreen: 15, on: true },
    ],
    noise: [],
    talker: { position: v3(-opts.screenWidthM / 2 - 0.8, 1.6, 1.0), levelDbAt1m: 66, micGainDb: 10, micOn: false, hasMic: true },
    rt60S: 0.8,
    timeOfDay: 10,
    headingDeg: 180,
    daylightLux: 150,
  }
}

export const flatRoom = (rows: number, cols: number, o: Partial<RoomOptions> = {}): Room =>
  baseRoom({ name: 'Flat room', ...o, rows, cols, risePerRowM: 0 })

export const rakedHall = (rows: number, cols: number, risePerRowM = 0.25, o: Partial<RoomOptions> = {}): Room =>
  baseRoom({ name: 'Raked hall', ...o, rows, cols, risePerRowM })

/** A pillar (or other box) centred at (x, z) on the floor. */
export function pillar(id: string, x: number, z: number, room: Room, sizeM = 0.5): Occluder {
  return { id, kind: 'pillar', min: v3(x - sizeM / 2, 0, z - sizeM / 2), max: v3(x + sizeM / 2, room.heightM, z + sizeM / 2) }
}

/** Add a pillar and remove the seats it stands on. */
export function addPillar(room: Room, id: string, x: number, z: number, sizeM = 0.5): void {
  const p = pillar(id, x, z, room, sizeM)
  room.occluders.push(p)
  const clear = 0.3
  room.seats = room.seats.filter(
    (s) => !(s.eye.x > p.min.x - clear && s.eye.x < p.max.x + clear && s.eye.z > p.min.z - clear && s.eye.z < p.max.z + clear),
  )
}

export function standingPerson(id: string, x: number, z: number): Occluder {
  return { id, kind: 'person', min: v3(x - 0.25, 0, z - 0.15), max: v3(x + 0.25, 1.75, z + 0.15) }
}

export const headCentre = (s: Seat): Vec3 => v3(s.eye.x, s.eye.y + HEAD_ABOVE_EYE_M, s.eye.z)
