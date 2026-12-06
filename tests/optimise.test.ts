import { beforeAll, describe, expect, test } from 'vitest'
import { benchmarkMarkdown, runBenchmark, type BenchmarkRow } from '@/engine/benchmark'
import { checkConstraints, optimise } from '@/engine/optimise'
import { applyRepair, validateLayout } from '@/engine/repairs'
import { addPillar, flatRoom } from '@/engine/room'
import { layoutOf, type Slide } from '@/engine/slide'
import { loadScenarios } from '@/engine/scenarios'
import { physicsSlide } from '@/engine/slides'

let rows: BenchmarkRow[]
beforeAll(() => {
  const t0 = performance.now()
  rows = runBenchmark()
  console.log(`[bench] 5 scenarios × 4 plans in ${(performance.now() - t0).toFixed(0)} ms\n\n${benchmarkMarkdown(rows)}\n`)
})

describe('Phase 2 targets (SPEC §8, BUILD_PLAN Phase 2)', () => {
  test('max-average harms at least one seat in at least 3 scenarios', () => {
    expect(rows.filter((r) => r.comparison.plans.average.seatsWorse > 0).length).toBeGreaterThanOrEqual(3)
  })
  test('Percept harms no seat and loses no critical element, in every scenario', () => {
    for (const r of rows) {
      expect(r.comparison.plans.percept.seatsWorse, r.scenario.id).toBe(0)
      expect(r.comparison.plans.percept.criticalLost, r.scenario.id).toBe(0)
    }
  })
  test("Percept's worst seat beats the original and share+captions in scenarios 1–4", () => {
    for (const r of rows.slice(0, 4)) {
      const p = r.comparison.plans
      expect(p.percept.worst, r.scenario.id).toBeGreaterThan(p.original.worst + 5)
      expect(p.percept.worst, r.scenario.id).toBeGreaterThan(p.share.worst + 5)
    }
  })
  test("Percept's worst seat beats max-average, except where max-average only got there by harming seats", () => {
    let wins = 0
    for (const r of rows.slice(0, 4)) {
      const p = r.comparison.plans
      if (p.percept.worst >= p.average.worst) wins++
      else expect(p.average.seatsWorse, r.scenario.id).toBeGreaterThan(0)
    }
    expect(wins).toBeGreaterThanOrEqual(3)
  })
  test('scenario 5 triggers the impossible report with reasons and a checked suggestion', () => {
    const report = rows[4].comparison.report
    expect(report).not.toBeNull()
    expect(report!.seats[0].lost.length).toBeGreaterThan(0)
    expect(report!.seats[0].lost[0].reason).toMatch(/pillar/)
    expect(report!.suggestions.length).toBeGreaterThan(0)
    expect(report!.suggestions[0].worstAfter).toBeGreaterThan(rows[4].comparison.plans.percept.worst)
  })
})

describe('repairs', () => {
  test('every plan preserves all content, stays in the safe area and never overlaps', () => {
    for (const r of rows) {
      const orig = layoutOf(r.scenario.slide)
      for (const name of ['average', 'percept'] as const) {
        expect(validateLayout(r.comparison.plans[name].layout, orig), `${r.scenario.id}/${name}`).toBeNull()
        expect(r.comparison.plans[name].layout.frames.length).toBeLessThanOrEqual(2)
      }
    }
  })
  test('split keeps every element and the frame budget', () => {
    const l = applyRepair(layoutOf(physicsSlide), { kind: 'split', fill: 2, spread: true }, { maxFramesPerSlide: 2 })!
    expect(l.frames.length).toBe(2)
    expect(validateLayout(l, layoutOf(physicsSlide))).toBeNull()
    expect(applyRepair(layoutOf(physicsSlide), { kind: 'split', fill: 2, spread: true }, { maxFramesPerSlide: 1 })).toBeNull()
  })
  test('constraint violations are rejected: a plan that harms a seat is reported', () => {
    const sc = loadScenarios()[0]
    const avg = rows[0].comparison.plans.average
    const c = checkConstraints(sc.room, layoutOf(sc.slide), avg.layout)
    expect(c.worse).toBe(avg.seatsWorse)
  })
  test('the critical-element loophole is closed: trading an equation for two labels is rejected', () => {
    // One seat behind a pillar's shadow on the right half of the screen.
    const room = flatRoom(1, 1, { frontRowZM: 6 })
    addPillar(room, 'p', 0.9, 3, 0.4)
    room.seats[0].eye.x = 0
    const slide: Slide = {
      id: 't',
      title: 't',
      theme: 'highContrast',
      elements: [
        { id: 'eq', kind: 'equation', content: 'E=mc^2', box: { x: 0.1, y: 0.4, w: 0.3, h: 0.15 }, fontFrac: 0.05, importance: 5 },
        { id: 'l1', kind: 'label', content: 'a', box: { x: 0.12, y: 0.1, w: 0.1, h: 0.04 }, fontFrac: 0.004, importance: 3 },
        { id: 'l2', kind: 'label', content: 'b', box: { x: 0.12, y: 0.2, w: 0.1, h: 0.04 }, fontFrac: 0.004, importance: 3 },
      ],
    }
    const orig = layoutOf(slide)
    // Candidate: labels made readable, equation moved into the pillar's shadow.
    const cand = {
      ...orig,
      frames: [
        [
          { ...slide.elements[0], box: { x: 0.6, y: 0.4, w: 0.3, h: 0.15 } },
          { ...slide.elements[1], fontFrac: 0.05, box: { x: 0.1, y: 0.1, w: 0.3, h: 0.1 } },
          { ...slide.elements[2], fontFrac: 0.05, box: { x: 0.1, y: 0.25, w: 0.3, h: 0.1 } },
        ],
      ],
    }
    const c = checkConstraints(room, orig, cand)
    expect(c.idcAfter[0]).toBeGreaterThan(c.idcBefore[0]) // the seat "improves" overall…
    expect(c.critLost).toBe(1) // …but loses the equation, so Percept rejects it
    expect(c.worse).toBe(1)
  })
  test('determinism: same input → same plan', () => {
    const sc = loadScenarios()[1]
    const a = optimise(sc.room, layoutOf(sc.slide))
    const b = optimise(sc.room, layoutOf(sc.slide))
    expect(JSON.stringify(a.plans.percept.repairs)).toBe(JSON.stringify(b.plans.percept.repairs))
    expect(a.plans.percept.idc).toEqual(b.plans.percept.idc)
  })
})
