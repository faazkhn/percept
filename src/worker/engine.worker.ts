import { expose } from 'comlink'
import {
  ENGINE_VERSION,
  evaluateLayout,
  glareGrid,
  inspectSeat,
  optimise,
  prepareRoom,
  silhouettes,
  type Layout,
  type OptimiseOptions,
  type Room,
  type SightCache,
} from '@/engine'

// Sightlines survive edits that don't move geometry (lights, noise, theme, layout).
let cache: SightCache | undefined

function prepared(room: Room) {
  const pr = prepareRoom(room, cache)
  cache = pr.cache
  return pr
}

const api = {
  ping: () => `pong ${ENGINE_VERSION}`,
  evaluate(room: Room, layout: Layout) {
    const t0 = performance.now()
    const result = evaluateLayout(prepared(room), layout)
    return { ...result, ms: performance.now() - t0 }
  },
  /** Everything the seat inspector and POV need for one seat, for several layouts. */
  seat(room: Room, layouts: Layout[], seatIdx: number) {
    const pr = prepared(room)
    return {
      layouts: layouts.map((l) => inspectSeat(pr, l, seatIdx)),
      speech: pr.speech[seatIdx],
      silhouettes: silhouettes(room, seatIdx),
      glare: glareGrid(room, seatIdx),
      ambientLux: pr.ambientLux,
    }
  },
  optimise(room: Room, layout: Layout, options: Partial<OptimiseOptions> = {}) {
    return optimise(room, layout, options, prepared(room))
  },
}

export type EngineApi = typeof api
expose(api)
