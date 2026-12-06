import { useMemo } from 'react'
import { create } from 'zustand'
import {
  layoutOf,
  loadScenarios,
  v3,
  type Comparison,
  type Layout,
  type PlanName,
  type Room,
  type Scenario,
  type Slide,
} from '@/engine'
import type { EngineApi } from '@/worker/engine.worker'
import { compiler, engine } from '@/worker/client'

export type Evaluation = Awaited<ReturnType<EngineApi['evaluate']>>
export type SeatInfo = Awaited<ReturnType<EngineApi['seat']>>

interface State {
  scenarios: Scenario[]
  scenarioId: string
  baseRoom: Room
  room: Room
  slide: Slide
  original: Layout
  evaluation: Evaluation | null
  comparison: Comparison | null
  compiling: boolean
  /** Which plan the twin, map and POV "after" show. */
  view: PlanName
  selectedSeat: number | null
  seatInfo: SeatInfo | null
  /** Round-trip time of the last re-measure (ms), shown in the UI. */
  lastMs: number | null
  selectedOccluder: string | null

  loadScenario(id: string): void
  loadCustom(room: Room, slide: Slide): void
  editRoom(fn: (r: Room) => void): void
  reset(): void
  selectSeat(i: number | null): void
  setView(v: PlanName): void
  selectOccluder(id: string | null): void
}

let seq = 0
let compileSeq = 0
let compileTimer: ReturnType<typeof setTimeout> | undefined

export const useStore = create<State>((set, get) => {
  const scenarios = loadScenarios()
  const first = scenarios[0]

  async function refreshSeat() {
    const { selectedSeat, room, original, comparison } = get()
    if (selectedSeat == null || selectedSeat >= room.seats.length) return set({ seatInfo: null })
    const layouts = comparison ? [original, comparison.plans.percept.layout] : [original]
    const info = await engine.seat(room, layouts, selectedSeat)
    if (get().room === room && get().selectedSeat === selectedSeat) set({ seatInfo: info })
  }

  async function refresh() {
    const my = ++seq
    const { room, original } = get()
    const t0 = performance.now()
    const evaluation = await engine.evaluate(room, original)
    if (my !== seq) return
    set({ evaluation, lastMs: performance.now() - t0 })
    void refreshSeat()
    clearTimeout(compileTimer)
    compileTimer = setTimeout(async () => {
      const mine = ++compileSeq
      set({ compiling: true })
      const comparison = await compiler.optimise(room, original)
      if (mine !== compileSeq || get().room !== room) return
      set({ comparison, compiling: false })
      void refreshSeat()
    }, 120)
  }

  const start = (sc: { room: Room; slide: Slide; id: string }) => {
    set({
      scenarioId: sc.id,
      baseRoom: structuredClone(sc.room),
      room: sc.room,
      slide: sc.slide,
      original: layoutOf(sc.slide),
      comparison: null,
      evaluation: null,
      selectedSeat: null,
      seatInfo: null,
      selectedOccluder: null,
    })
    void refresh()
  }

  queueMicrotask(() => start(first))

  return {
    scenarios,
    scenarioId: first.id,
    baseRoom: first.room,
    room: first.room,
    slide: first.slide,
    original: layoutOf(first.slide),
    evaluation: null,
    comparison: null,
    compiling: false,
    view: 'original',
    selectedSeat: null,
    seatInfo: null,
    lastMs: null,
    selectedOccluder: null,

    loadScenario(id) {
      const sc = loadScenarios().find((s) => s.id === id)
      if (sc) start(sc)
    },
    loadCustom(room, slide) {
      start({ id: 'custom', room, slide })
    },
    editRoom(fn) {
      const r = structuredClone(get().room)
      fn(r)
      // Seat indices change if seats were removed; drop the selection rather than point at the wrong seat.
      const seatsChanged = r.seats.length !== get().room.seats.length
      set(seatsChanged ? { room: r, selectedSeat: null, seatInfo: null } : { room: r })
      void refresh()
    },
    reset() {
      set({ room: structuredClone(get().baseRoom), selectedOccluder: null })
      void refresh()
    },
    selectSeat(i) {
      set({ selectedSeat: i, seatInfo: null })
      void refreshSeat()
    },
    setView(v) {
      set({ view: v })
    },
    selectOccluder(id) {
      set({ selectedOccluder: id })
    },
  }
})

/** IDC per seat for the plan currently shown (falls back to the original while compiling). */
export function useShownIdc(): number[] | null {
  const view = useStore((s) => s.view)
  const comparison = useStore((s) => s.comparison)
  const evaluation = useStore((s) => s.evaluation)
  return useMemo(() => {
    if (view !== 'original' && comparison) return comparison.plans[view].idc
    return evaluation ? evaluation.seats.map((x) => x.idc) : null
  }, [view, comparison, evaluation])
}

// ---------- room edits used by the toolbar ----------

let nextId = 1
export const edits = {
  addPillar: (r: Room) =>
    r.occluders.push({ id: `pillar-${nextId++}`, kind: 'pillar', min: v3(-0.2, 0, r.depthM / 2 - 0.2), max: v3(0.2, r.heightM, r.depthM / 2 + 0.2) }),
  addPerson: (r: Room) =>
    r.occluders.push({ id: `person-${nextId++}`, kind: 'person', min: v3(0.6, 0, 1.6), max: v3(1.1, 1.75, 1.9) }),
  moveOccluder: (r: Room, id: string, x: number, z: number) => {
    const o = r.occluders.find((q) => q.id === id)
    if (!o) return
    const hw = (o.max.x - o.min.x) / 2
    const hd = (o.max.z - o.min.z) / 2
    o.min = v3(x - hw, o.min.y, z - hd)
    o.max = v3(x + hw, o.max.y, z + hd)
  },
  removeOccluder: (r: Room, id: string) => {
    r.occluders = r.occluders.filter((o) => o.id !== id)
  },
  setAc: (r: Room, levelDb: number) => {
    let ac = r.noise.find((n) => n.id === 'ac')
    if (!ac) {
      ac = { id: 'ac', label: 'air-conditioning unit', position: v3(r.widthM / 2 - 0.6, 2.6, r.depthM - 0.4), levelDbAt1m: levelDb, on: true }
      r.noise.push(ac)
    }
    ac.levelDbAt1m = levelDb
    ac.on = levelDb > 40
  },
}

// Scripted demos (tools/record.mjs) drive the room through this handle; it changes nothing on its own.
;(window as unknown as { __percept: unknown }).__percept = { useStore, edits }
