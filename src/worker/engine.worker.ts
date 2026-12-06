import { expose } from 'comlink'
import {
  ENGINE_VERSION,
  evaluateLayout,
  inspectSeat,
  prepareRoom,
  type Layout,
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
  inspect(room: Room, layout: Layout, seatIdx: number) {
    const pr = prepared(room)
    return { frames: inspectSeat(pr, layout, seatIdx), speech: pr.speech[seatIdx], ambientLux: pr.ambientLux }
  },
}

export type EngineApi = typeof api
expose(api)
