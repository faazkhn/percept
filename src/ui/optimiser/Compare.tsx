import { useState } from 'react'
import type { PlanName, Room } from '@/engine'
import { useStore } from '@/state/store'
import { idcColor } from '../colors'
import { ImpossibleReport } from './ImpossibleReport'
import './compare.css'

export const PLAN_LABEL: Record<PlanName, string> = {
  original: 'Original',
  share: 'Share slides + captions',
  average: 'Maximise average',
  percept: 'Percept',
}

const PLAN_NOTE: Record<PlanName, string> = {
  original: 'The deck as designed.',
  share: 'Common practice: captions under a shrunk slide; the deck on personal devices (not counted).',
  average: 'Same search, objective = mean seat. No fairness constraints.',
  percept: 'Worst seat first (leximin). No seat worse, no critical element lost.',
}

function MiniMap({ room, idc }: { room: Room; idc: number[] }) {
  const xs = room.seats.map((s) => s.eye.x)
  const zs = room.seats.map((s) => s.eye.z)
  const minX = Math.min(...xs) - 0.4
  const minZ = Math.min(...zs) - 0.6
  const kx = 10 / 0.6
  const kz = 10 / 0.95
  const W = (Math.max(...xs) + 0.4 - minX) * kx
  const H = (Math.max(...zs) + 0.6 - minZ) * kz
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mini" aria-hidden>
      {room.seats.map((s, i) => (
        <rect key={s.id} x={(s.eye.x - minX) * kx - 4.3} y={(s.eye.z - minZ) * kz - 4.3} width={8.6} height={8.6} rx={1.6} fill={idcColor(idc[i] ?? 0)} />
      ))}
      {room.occluders.map((o) => (
        <rect key={o.id} x={(o.min.x - minX) * kx} y={(o.min.z - minZ) * kz} width={(o.max.x - o.min.x) * kx} height={Math.max(3, (o.max.z - o.min.z) * kz)} fill="#8a929d" />
      ))}
    </svg>
  )
}

export function Compare() {
  const room = useStore((s) => s.room)
  const comparison = useStore((s) => s.comparison)
  const compiling = useStore((s) => s.compiling)
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const [showReport, setShowReport] = useState(false)
  if (!comparison) {
    return (
      <section className="card compare" aria-busy="true">
        <p className="fine">{compiling ? 'Compiling for this room…' : 'Waiting for the engine…'}</p>
      </section>
    )
  }
  const plans = comparison.plans
  const shown = view === 'original' || view === 'share' ? plans.percept : plans[view]
  const report = comparison.report
  return (
    <section className="card compare" aria-labelledby="cmp-h">
      <header className="card-h">
        <h2 id="cmp-h">Four ways to deliver this slide</h2>
        <span className="fine nomargin">{compiling ? 'recompiling…' : `${(plans.average.evaluated + plans.percept.evaluated).toLocaleString()} layouts scored in ${Math.round(comparison.ms)} ms`}</span>
      </header>
      <div className="cols" role="group" aria-label="Show plan in the room">
        {(['original', 'share', 'average', 'percept'] as const).map((name) => {
          const p = plans[name]
          const harmed = p.seatsWorse > 0
          return (
            <button key={name} className={`col col-${name}`} aria-pressed={view === name} onClick={() => setView(name)}>
              <span className="col-name">{PLAN_LABEL[name]}</span>
              <MiniMap room={room} idc={p.idc} />
              <span className="metric">
                <span>Worst seat</span>
                <b>{Math.round(p.worst)}</b>
              </span>
              <span className="metric">
                <span>Mean</span>
                <b>{Math.round(p.mean)}</b>
              </span>
              <span className={`metric ${harmed ? 'harm' : ''}`}>
                <span>Seats made worse</span>
                <b>{name === 'original' ? '—' : p.seatsWorse}</b>
              </span>
              <span className={`metric ${p.criticalLost ? 'harm' : ''}`}>
                <span>Critical losses</span>
                <b>{name === 'original' ? '—' : p.criticalLost}</b>
              </span>
            </button>
          )
        })}
      </div>
      <p className="fine">{PLAN_NOTE[view]}</p>
      <div className="repairs">
        <h3>
          {shown.name === 'percept' ? 'What Percept changed' : 'What maximise-average changed'} <span className="fine nomargin">· nothing deleted</span>
        </h3>
        {shown.reasons.length ? (
          <ol>
            {shown.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
        ) : (
          <p className="fine">No repair improves the worst seat without harming another.</p>
        )}
      </div>
      {report && (
        <button className="report-cta" onClick={() => setShowReport(true)}>
          <b>{report.seatsBelow} seat{report.seatsBelow === 1 ? '' : 's'} still below {report.target}%.</b> Here's why, and what would fix it →
        </button>
      )}
      {showReport && report && <ImpossibleReport report={report} onClose={() => setShowReport(false)} />}
    </section>
  )
}
