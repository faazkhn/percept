// Optimisers (SPEC §8): average-max, Percept (leximin + no-regression constraints) and the
// common-practice baseline, all scored by the same engine on the same search space.

import { availabilityMatrix, prepareRoom, visualAvailability, type PreparedRoom } from './perception'
import {
  ENLARGE_FACTORS,
  REGIONS,
  applyRepair,
  captionElement,
  describeRepair,
  type Repair,
} from './repairs'
import type { Room } from './room'
import { ACCESSIBLE_THRESHOLD, isCritical, type Layout, type SlideElement } from './slide'
import { diagnose, type ImpossibleReport } from './report'

export interface OptimiseOptions {
  beamWidth: number
  depth: number
  maxFramesPerSlide: number
  epsilon: number // IDC points a seat may drop by (rounding), SPEC §8 B.1
  target: number // worst-seat IDC (0..100) below which we report infeasibility
}

export const DEFAULT_OPTIONS: OptimiseOptions = {
  beamWidth: 12,
  depth: 6,
  maxFramesPerSlide: 2,
  epsilon: 1,
  target: 85,
}

export type PlanName = 'original' | 'share' | 'average' | 'percept'

export interface PlanResult {
  name: PlanName
  layout: Layout
  repairs: Repair[]
  reasons: string[]
  idc: number[] // per seat, same order as room.seats
  worst: number
  mean: number
  seatsWorse: number
  criticalLost: number
  evaluated: number // candidate layouts scored
}

interface Scored {
  layout: Layout
  repairs: Repair[]
  idc: Float64Array
  sorted: Float64Array
  mean: number
  best: Float64Array[]
  ids: string[]
}

function score(pr: PreparedRoom, layout: Layout, repairs: Repair[]): Scored {
  const m = availabilityMatrix(pr, layout)
  const w = m.elements.map((e) => e.importance)
  const wSum = w.reduce((a, b) => a + b, 0) || 1
  const n = pr.room.seats.length
  const idc = new Float64Array(n)
  for (let si = 0; si < n; si++) {
    let num = 0
    for (let i = 0; i < w.length; i++) num += w[i] * m.best[i][si]
    idc[si] = (100 * num) / wSum
  }
  const sorted = Float64Array.from(idc).sort()
  return { layout, repairs, idc, sorted, mean: idc.reduce((a, b) => a + b, 0) / n, best: m.best, ids: m.elementIds }
}

const TOL = 1e-6
/** Leximin: compare ascending-sorted IDC vectors; >0 when a is better. */
export function leximinCompare(a: Float64Array, b: Float64Array): number {
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    if (d > TOL) return 1
    if (d < -TOL) return -1
  }
  return 0
}

/** Constraint checks for Percept (SPEC §8 B.1, B.2). Returns violation count (0 = feasible). */
/**
 * Constraint checks for Percept (SPEC §8 B.1, B.2). A seat is harmed if its IDC drops by more
 * than ε or it loses a critical element it could access before.
 */
function violations(s: Scored, base: Scored, criticalIdx: number[], eps: number): { worse: number; critLost: number } {
  const harmed = new Uint8Array(s.idc.length)
  for (let si = 0; si < s.idc.length; si++) if (s.idc[si] < base.idc[si] - eps) harmed[si] = 1
  let critLost = 0
  for (const bi of criticalIdx) {
    const i = s.ids.indexOf(base.ids[bi])
    for (let si = 0; si < s.idc.length; si++) {
      if (base.best[bi][si] >= ACCESSIBLE_THRESHOLD && (i < 0 || s.best[i][si] < ACCESSIBLE_THRESHOLD)) {
        critLost++
        harmed[si] = 1
      }
    }
  }
  return { worse: harmed.reduce((a, b) => a + b, 0), critLost }
}

const layoutKey = (l: Layout) =>
  l.theme +
  l.frames
    .map((f) =>
      f
        .map((e) => `${e.id}:${e.box.x.toFixed(3)},${e.box.y.toFixed(3)},${e.box.w.toFixed(3)},${e.fontFrac.toFixed(4)}`)
        .sort()
        .join(';'),
    )
    .join('|')

function candidateRepairs(s: Scored, opts: OptimiseOptions): Repair[] {
  const l = s.layout
  const out: Repair[] = []
  if (l.theme !== 'highContrast') out.push({ kind: 'theme', theme: 'highContrast' })
  const hasCaptions = l.frames.some((f) => f.some((e) => e.kind === 'caption'))
  const hasSpeech = l.frames.some((f) => f.some((e) => e.kind === 'speech'))
  if (hasSpeech && !hasCaptions) out.push({ kind: 'captions', position: 'top' }, { kind: 'captions', position: 'bottom' })
  if (l.frames.length < opts.maxFramesPerSlide)
    for (const fill of [2, 1.5, 1.25]) for (const spread of [true, false]) out.push({ kind: 'split', fill, spread })
  const elements = new Map<string, SlideElement>()
  for (const f of l.frames) for (const e of f) if (e.kind !== 'speech' && e.kind !== 'caption') elements.set(e.id, e)
  for (const k of ['label', 'body', 'equation', 'conclusion'] as const)
    if ([...elements.values()].filter((e) => e.kind === k).length > 1)
      for (const factor of ENLARGE_FACTORS) out.push({ kind: 'enlargeKind', elementKind: k, factor })
  // Only repair elements that some seat is losing.
  for (const [id] of elements) {
    const i = s.ids.indexOf(id)
    if (i < 0) continue
    if (!s.best[i].some((a) => a < ACCESSIBLE_THRESHOLD)) continue
    for (const factor of ENLARGE_FACTORS) out.push({ kind: 'enlarge', elementId: id, factor })
    // Labels belong next to the diagram they annotate, so they grow in place but never move away.
    if (elements.get(id)!.kind !== 'label') for (const region of REGIONS) out.push({ kind: 'move', elementId: id, region })
  }
  return out
}

interface SearchConfig {
  better: (a: Scored, b: Scored) => number // >0 if a better
  feasible: (s: Scored) => boolean
  /** Second ranking that fills half the beam, so a greedy objective doesn't get stuck. */
  diversity?: (a: Scored, b: Scored) => number
  onScored?: (s: Scored) => void
}

function beamSearch(pr: PreparedRoom, start: Scored, cfg: SearchConfig, opts: OptimiseOptions) {
  let beam: Scored[] = [start]
  let best = start
  const seen = new Set([layoutKey(start.layout)])
  let evaluated = 0
  for (let d = 0; d < opts.depth; d++) {
    const next: Scored[] = []
    for (const s of beam) {
      for (const r of candidateRepairs(s, opts)) {
        const nl = applyRepair(s.layout, r, opts)
        if (!nl) continue
        const key = layoutKey(nl)
        if (seen.has(key)) continue
        seen.add(key)
        const sc = score(pr, nl, [...s.repairs, r])
        evaluated++
        cfg.onScored?.(sc)
        if (!cfg.feasible(sc)) continue
        next.push(sc)
        if (cfg.better(sc, best) > 0) best = sc
      }
    }
    if (!next.length) break
    // Stable sorts keep candidate order as the deterministic tie-break.
    const primary = [...next].sort((a, b) => cfg.better(b, a))
    if (cfg.diversity) {
      const half = Math.ceil(opts.beamWidth / 2)
      const chosen = primary.slice(0, half)
      for (const c of [...next].sort((a, b) => cfg.diversity!(b, a))) {
        if (chosen.length >= opts.beamWidth) break
        if (!chosen.includes(c)) chosen.push(c)
      }
      beam = chosen
    } else beam = primary.slice(0, opts.beamWidth)
  }
  return { best, evaluated }
}

// ---------- reasons ----------

type Factor = 'legibility' | 'visible' | 'glare' | 'contrast' | 'angle'
const FACTOR_WHY: Record<Factor, string> = {
  legibility: 'too small to read',
  visible: 'hidden behind heads or a pillar',
  glare: 'washed out by sun glare',
  contrast: 'low contrast under the room lights',
  angle: 'at too steep a viewing angle',
}

const seatsN = (n: number) => `${n} seat${n === 1 ? '' : 's'}`

function rowsLabel(room: Room, seatIdx: number[]): string {
  const rows = [...new Set(seatIdx.map((i) => room.seats[i].row))].sort((a, b) => a - b)
  if (!rows.length) return ''
  return rows.length === 1 ? `row ${rows[0]}` : `rows ${rows[0]}–${rows.at(-1)}`
}

function limitingFactor(pr: PreparedRoom, si: number, e: SlideElement, theme: Layout['theme']): Factor {
  const a = visualAvailability(pr, si, e, theme)
  const f: [Factor, number][] = [
    ['legibility', a.legibility],
    ['visible', a.visible],
    ['glare', a.glare],
    ['contrast', a.contrast],
    ['angle', a.angle],
  ]
  return f.sort((x, y) => x[1] - y[1])[0][0]
}

function explain(pr: PreparedRoom, steps: Scored[], nameOf: (id: string) => string): string[] {
  const out: string[] = []
  for (let k = 1; k < steps.length; k++) {
    const prev = steps[k - 1]
    const cur = steps[k]
    const r = cur.repairs[k - 1]
    const head = describeRepair(r, nameOf)
    const gained: number[] = []
    for (let si = 0; si < cur.idc.length; si++) if (cur.idc[si] > prev.idc[si] + 0.5) gained.push(si)
    if (!gained.length) {
      out.push(`${head}: makes room for the next change`)
      continue
    }
    if (r.kind === 'captions') {
      const deaf = gained.filter((si) => pr.speech[si].availability < ACCESSIBLE_THRESHOLD)
      out.push(`${head}: speech is hard to follow at ${seatsN(deaf.length || gained.length)} (${rowsLabel(pr.room, deaf.length ? deaf : gained)})`)
      continue
    }
    if (r.kind === 'split' || r.kind === 'theme') {
      out.push(`${head}: raises ${seatsN(gained.length)} (${rowsLabel(pr.room, gained)})`)
      continue
    }
    // Element repairs: why was the element lost before?
    const id = r.kind === 'enlargeKind' ? null : r.elementId
    const prevEls = prev.layout.frames.flat().filter((e) => (id ? e.id === id : r.kind === 'enlargeKind' && e.kind === r.elementKind))
    const counts = new Map<Factor, number>()
    for (const si of gained) for (const e of prevEls.slice(0, 1)) {
      const f = limitingFactor(pr, si, e, prev.layout.theme)
      counts.set(f, (counts.get(f) ?? 0) + 1)
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    out.push(top ? `${head}: it was ${FACTOR_WHY[top[0]]} for ${seatsN(top[1])} (${rowsLabel(pr.room, gained)})` : head)
  }
  return out
}

// ---------- public API ----------

/** "Share the slides + captions": original layout shrunk to fit captions below it (SPEC §8 C). */
export function shareLayout(layout: Layout): Layout {
  const speech = layout.frames.flat().find((e) => e.kind === 'speech')
  if (!speech) return layout
  const k = 0.82
  const cap = captionElement('bottom', speech.content)
  return {
    ...layout,
    frames: layout.frames.map((f) => [
      ...f.map((e) =>
        e.kind === 'speech'
          ? e
          : { ...e, fontFrac: e.fontFrac * k, box: { x: 0.09 + e.box.x * k, y: e.box.y * k, w: e.box.w * k, h: e.box.h * k } },
      ),
      { ...cap, box: { ...cap.box, y: 0.84 } },
    ]),
  }
}

export interface Comparison {
  plans: Record<PlanName, PlanResult>
  report: ImpossibleReport | null
  ms: number
}

export function optimise(room: Room, original: Layout, options: Partial<OptimiseOptions> = {}, prepared?: PreparedRoom): Comparison {
  const t0 = performance.now()
  const opts = { ...DEFAULT_OPTIONS, ...options }
  const pr = prepared ?? prepareRoom(room)
  const base = score(pr, original, [])
  const criticalIdx = base.ids
    .map((id, i) => [id, i] as const)
    .filter(([id]) => isCritical(original.frames.flat().find((e) => e.id === id)!))
    .map(([, i]) => i)
  const nameOf = (id: string) => {
    const e = original.frames.flat().find((x) => x.id === id)
    return e ? `the ${e.kind === 'body' || e.kind === 'label' ? `"${e.content.slice(0, 28)}${e.content.length > 28 ? '…' : ''}"` : e.kind} ${e.kind === 'label' ? 'label' : ''}`.replace(/\s+$/, '') : id
  }

  const finish = (name: PlanName, s: Scored, evaluated: number): PlanResult => {
    const v = violations(s, base, criticalIdx, opts.epsilon)
    // Replay to explain each step.
    const steps: Scored[] = [base]
    let l = original
    for (const r of s.repairs) {
      l = applyRepair(l, r, opts)!
      steps.push(score(pr, l, steps.at(-1)!.repairs.concat(r)))
    }
    return {
      name,
      layout: s.layout,
      repairs: s.repairs,
      reasons: name === 'share' ? ['Captions shown below the slide (slide shrunk to make room); deck shared to personal devices, which does not count as delivery in the room'] : explain(pr, steps, nameOf),
      idc: [...s.idc],
      worst: s.sorted[0],
      mean: s.mean,
      seatsWorse: v.worse,
      criticalLost: v.critLost,
      evaluated,
    }
  }

  const perceptFeasible = (s: Scored) => {
    const v = violations(s, base, criticalIdx, opts.epsilon)
    return v.worse === 0 && v.critLost === 0
  }
  const leximin = (a: Scored, b: Scored) => leximinCompare(a.sorted, b.sorted)
  // Percept picks the leximin-best feasible plan among everything either search scored.
  let perceptBest = base
  const consider = (s: Scored) => {
    if (leximin(s, perceptBest) > 0 && perceptFeasible(s)) perceptBest = s
  }
  const avg = beamSearch(pr, base, { better: (a, b) => a.mean - b.mean, feasible: () => true, onScored: consider }, opts)
  const percept = beamSearch(
    pr,
    base,
    { better: leximin, feasible: perceptFeasible, diversity: (a, b) => a.mean - b.mean, onScored: consider },
    opts,
  )
  const share = score(pr, shareLayout(original), [])
  const plans: Record<PlanName, PlanResult> = {
    original: finish('original', base, 0),
    share: finish('share', share, 0),
    average: finish('average', avg.best, avg.evaluated),
    percept: finish('percept', perceptBest, avg.evaluated + percept.evaluated),
  }
  const report = plans.percept.worst < opts.target ? diagnose(pr, plans.percept, opts.target) : null
  return { plans, report, ms: performance.now() - t0 }
}

/** Check Percept's no-regression constraints for an arbitrary candidate layout. */
export function checkConstraints(room: Room, original: Layout, candidate: Layout, epsilon = DEFAULT_OPTIONS.epsilon) {
  const pr = prepareRoom(room)
  const base = score(pr, original, [])
  const cand = score(pr, candidate, [])
  const criticalIdx = base.ids
    .map((id, i) => [id, i] as const)
    .filter(([id]) => isCritical(original.frames.flat().find((e) => e.id === id)!))
    .map(([, i]) => i)
  return { ...violations(cand, base, criticalIdx, epsilon), idcBefore: [...base.idc], idcAfter: [...cand.idc] }
}
