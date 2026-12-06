// Simplified speech transmission index (Houtgast–Steeneken), single broadband band.
// SPEC §6.5. Levels in dB, times in seconds.

import { len, ramp, sub, type Vec3 } from './geometry'
import type { Room } from './room'

export const STI_FREQS_HZ = [0.63, 0.8, 1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10, 12.5]
export const NOISE_FLOOR_DB = 35
export const STI_UNCERTAINTY = 0.05

const db2e = (db: number) => 10 ** (db / 10)
const e2db = (e: number) => 10 * Math.log10(e)

export function talkerLevelDb(room: Room): number {
  const t = room.talker
  return t.levelDbAt1m + (t.hasMic && t.micOn ? t.micGainDb : 0)
}

/** Direct + Sabine diffuse reverberant speech level at a point. */
export function speechLevelDb(room: Room, at: Vec3): number {
  const L1 = talkerLevelDb(room)
  const d = Math.max(1, len(sub(at, room.talker.position)))
  const direct = L1 - 20 * Math.log10(d)
  const volume = room.widthM * room.depthM * room.heightM
  const absorption = (0.161 * volume) / room.rt60S
  const reverberant = L1 + 10 * Math.log10((16 * Math.PI) / absorption)
  return e2db(db2e(direct) + db2e(reverberant))
}

export function noiseLevelDb(room: Room, at: Vec3): number {
  let e = db2e(NOISE_FLOOR_DB)
  for (const n of room.noise) {
    if (!n.on) continue
    const d = Math.max(1, len(sub(at, n.position)))
    e += db2e(n.levelDbAt1m - 20 * Math.log10(d))
  }
  return e2db(e)
}

/** STI from reverberation time and signal-to-noise ratio. */
export function sti(rt60S: number, snrDb: number): number {
  const noiseTerm = 1 / (1 + 10 ** (-snrDb / 10))
  let sum = 0
  for (const F of STI_FREQS_HZ) {
    const reverbTerm = 1 / Math.sqrt(1 + ((2 * Math.PI * F * rt60S) / 13.8) ** 2)
    const m = Math.min(0.999999, reverbTerm * noiseTerm)
    const snrApp = Math.max(-15, Math.min(15, 10 * Math.log10(m / (1 - m))))
    sum += (snrApp + 15) / 30
  }
  return sum / STI_FREQS_HZ.length
}

export interface SpeechAtSeat {
  speechDb: number
  noiseDb: number
  snrDb: number
  sti: number
  availability: number
}

export function speechAt(room: Room, at: Vec3): SpeechAtSeat {
  const speechDb = speechLevelDb(room, at)
  const noiseDb = noiseLevelDb(room, at)
  const snrDb = speechDb - noiseDb
  const s = sti(room.rt60S, snrDb)
  return { speechDb, noiseDb, snrDb, sti: s, availability: speechAvailability(s) }
}

/** 0 at STI ≤ 0.3, 1 at STI ≥ 0.6. */
export const speechAvailability = (stiValue: number): number => ramp(stiValue, 0.3, 0.6)
