// Runs every scenario through all four plans and formats the results table (README / video).

import { optimise, type Comparison, type PlanName } from './optimise'
import { loadScenarios, type Scenario } from './scenarios'
import { layoutOf } from './slide'

export interface BenchmarkRow {
  scenario: Scenario
  comparison: Comparison
}

export function runBenchmark(): BenchmarkRow[] {
  return loadScenarios().map((scenario) => ({ scenario, comparison: optimise(scenario.room, layoutOf(scenario.slide)) }))
}

const ORDER: PlanName[] = ['original', 'share', 'average', 'percept']
const f = (x: number) => x.toFixed(0)

export function benchmarkMarkdown(rows: BenchmarkRow[]): string {
  const head =
    '| Scenario | Worst-seat IDC (original / share+captions / max-average / **Percept**) | Mean IDC (same order) | Seats made worse (share+captions / max-average / Percept) | Critical losses (share+captions / max-average / Percept) | Seats below 85 after Percept |\n|---|---|---|---|---|---|'
  const body = rows.map(({ scenario, comparison: c }) => {
    const p = c.plans
    const worst = ORDER.map((n) => (n === 'percept' ? `**${f(p[n].worst)}**` : f(p[n].worst))).join(' / ')
    const mean = ORDER.map((n) => (n === 'percept' ? `**${f(p[n].mean)}**` : f(p[n].mean))).join(' / ')
    return `| ${scenario.name} | ${worst} | ${mean} | ${p.share.seatsWorse} / ${p.average.seatsWorse} / **${p.percept.seatsWorse}** | ${p.share.criticalLost} / ${p.average.criticalLost} / **${p.percept.criticalLost}** | ${c.report ? c.report.seatsBelow : 0} |`
  })
  return [head, ...body].join('\n')
}
