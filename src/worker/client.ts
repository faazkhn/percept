import { wrap } from 'comlink'
import type { EngineApi } from './engine.worker'

const spawn = () =>
  wrap<EngineApi>(new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }))

/** Fast queries (evaluate, seat inspection) — never queued behind a compile. */
export const engine = spawn()
/** Slow queries (optimise). */
export const compiler = spawn()
