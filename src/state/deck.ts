import { create } from 'zustand'
import {
  DEFAULT_IMPORTANCE,
  flatRoom,
  layoutOf,
  loadScenarios,
  rakedHall,
  type Comparison,
  type Room,
  type Slide,
} from '@/engine'
import { compiler } from '@/worker/client'

export interface CustomRoomSpec {
  rows: number
  cols: number
  raked: boolean
  screenWidthM: number
}

export type RoomChoice = { kind: 'preset'; id: string } | { kind: 'custom'; spec: CustomRoomSpec }

export function buildRoom(choice: RoomChoice): Room {
  if (choice.kind === 'preset') {
    const sc = loadScenarios().find((s) => s.id === choice.id)
    if (sc) return sc.room
  }
  const spec = choice.kind === 'custom' ? choice.spec : { rows: 12, cols: 10, raked: false, screenWidthM: 5 }
  const opts = { screenWidthM: spec.screenWidthM, screenBottomM: 1.8, frontRowZM: 2.8, name: 'Your room' }
  return spec.raked ? rakedHall(spec.rows, spec.cols, 0.3, opts) : flatRoom(spec.rows, spec.cols, opts)
}

interface DeckState {
  name: string | null
  slides: Slide[]
  notes: Record<string, string>
  room: RoomChoice
  results: Record<string, Comparison>
  progress: { done: number; total: number } | null
  setDeck(name: string, slides: Slide[]): void
  toggleCritical(slideId: string, elementId: string): void
  setNote(slideId: string, text: string): void
  setRoom(r: RoomChoice): void
  compile(): Promise<void>
}

/** The slide as the engine sees it: notes become the spoken 'speech' element. */
export function withNarration(slide: Slide, note: string | undefined): Slide {
  const elements = slide.elements.filter((e) => e.kind !== 'speech')
  if (note?.trim())
    elements.push({ id: 'speech', kind: 'speech', content: note.trim(), box: { x: 0, y: 0, w: 0, h: 0 }, fontFrac: 0, importance: DEFAULT_IMPORTANCE.speech })
  return { ...slide, elements }
}

let compileRun = 0

export const useDeck = create<DeckState>((set, get) => ({
  name: null,
  slides: [],
  notes: {},
  room: { kind: 'preset', id: 'full-house' },
  results: {},
  progress: null,
  setDeck(name, slides) {
    set({ name, slides, notes: {}, results: {}, progress: null })
  },
  toggleCritical(slideId, elementId) {
    set({
      results: {},
      slides: get().slides.map((s) =>
        s.id !== slideId
          ? s
          : {
              ...s,
              elements: s.elements.map((e) => {
                if (e.id !== elementId) return e
                const critical = !(e.critical ?? e.importance >= 4)
                return { ...e, critical, importance: critical ? Math.max(e.importance, 5) : Math.min(e.importance, DEFAULT_IMPORTANCE[e.kind] < 4 ? DEFAULT_IMPORTANCE[e.kind] : 3) }
              }),
            },
      ),
    })
  },
  setNote(slideId, text) {
    set({ notes: { ...get().notes, [slideId]: text }, results: {} })
  },
  setRoom(room) {
    set({ room, results: {} })
  },
  async compile() {
    const run = ++compileRun
    const { slides, notes, room } = get()
    const r = buildRoom(room)
    set({ results: {}, progress: { done: 0, total: slides.length } })
    const results: Record<string, Comparison> = {}
    for (let i = 0; i < slides.length; i++) {
      const s = withNarration(slides[i], notes[slides[i].id])
      results[s.id] = await compiler.optimise(r, layoutOf(s), { depth: 5, beamWidth: 10 })
      if (run !== compileRun) return
      set({ results: { ...results }, progress: { done: i + 1, total: slides.length } })
    }
    set({ progress: null })
  },
}))
