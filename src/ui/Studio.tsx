import { useEffect, useState } from 'react'
import { useStore } from '@/state/store'
import { Compare } from './optimiser/Compare'
import { Presenter } from './slide/Presenter'
import { deckUrl } from './router'
import { SeatMap, SeatTable } from './map/SeatMap'
import { Inspector } from './map/Inspector'
import { SeatPov } from './pov/SeatPov'
import { Toolbar } from './toolbar/Toolbar'
import { Twin, type CameraPreset } from './twin/Twin'
import './studio.css'

function Stats() {
  const evaluation = useStore((s) => s.evaluation)
  const comparison = useStore((s) => s.comparison)
  const compiling = useStore((s) => s.compiling)
  const lastMs = useStore((s) => s.lastMs)
  const p = comparison?.plans.percept
  return (
    <dl className="stats">
      <div>
        <dt>Worst seat</dt>
        <dd>
          {evaluation ? Math.round(evaluation.worst) : '…'}
          <span className="to">→ {p ? Math.round(p.worst) : '…'}</span>
        </dd>
      </div>
      <div>
        <dt>Mean</dt>
        <dd>
          {evaluation ? Math.round(evaluation.mean) : '…'}
          <span className="to">→ {p ? Math.round(p.mean) : '…'}</span>
        </dd>
      </div>
      <div>
        <dt>Seats made worse</dt>
        <dd>{p ? p.seatsWorse : '…'}</dd>
      </div>
      <div className="timing" aria-live="polite">
        <dt>Re-measured</dt>
        <dd>
          {lastMs != null ? `${Math.round(lastMs)} ms` : '…'}
          <span className="to">{compiling ? 'compiling…' : comparison ? `compiled in ${Math.round(comparison.ms)} ms` : ''}</span>
        </dd>
      </div>
    </dl>
  )
}

export function Studio() {
  const [preset, setPreset] = useState<CameraPreset>('overview')
  const [after, setAfter] = useState(false)
  const [frame, setFrame] = useState(0)
  const [table, setTable] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const slide = useStore((s) => s.slide)
  const scenarioId = useStore((s) => s.scenarioId)
  const scenario = useStore((s) => s.scenarios.find((x) => x.id === s.scenarioId))
  const room = useStore((s) => s.room)
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const comparison = useStore((s) => s.comparison)
  const selected = useStore((s) => s.selectedSeat)
  const reset = useStore((s) => s.reset)
  const frames = (after || view === 'percept') && comparison ? comparison.plans.percept.layout.frames.length : 1

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey) return
      if (e.key === 'r') reset()
      if (e.key === 'c') (setView('percept'), setAfter(true))
      if (e.key === 'p' && useStore.getState().comparison) setPresenting(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reset, setView])

  return (
    <div className="studio">
      <section className="stage" aria-label="3D room">
        <Toolbar />
        <div className="twin">
          <Twin preset={preset} frameIndex={frame} />
          <div className="cam" role="group" aria-label="Camera">
            {(['overview', 'lecturer', 'seat'] as const).map((p) => (
              <button key={p} aria-pressed={preset === p} disabled={p === 'seat' && selected == null} onClick={() => setPreset(p)}>
                {p === 'seat' ? 'Selected seat' : p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <div className="viewtoggle" role="group" aria-label="Show">
            <button aria-pressed={view === 'original'} onClick={() => setView('original')}>
              Original slide
            </button>
            <button aria-pressed={view === 'percept'} disabled={!comparison} onClick={() => setView('percept')}>
              Compiled for this room
            </button>
          </div>
          <p className="hint">Drag to orbit · click a seat · click a pillar to move it</p>
        </div>
      </section>
      <aside className="panel">
        <header className="panel-h">
          <p className="eyebrow">{room.name}</p>
          <h1>{scenario?.name ?? 'Your presentation'}</h1>
          {scenario && <p className="blurb">{scenario.blurb}</p>}
          <Stats />
          <div className="cta-row">
            {view === 'percept' ? (
              <button className="primary big" onClick={() => (setView('original'), setAfter(false))}>
                Show the original
              </button>
            ) : (
              <button className="primary big" disabled={!comparison} onClick={() => (setView('percept'), setAfter(true))} title="Compile for this room (C)">
                Compile for this room
              </button>
            )}
            <button className="big" disabled={!comparison} onClick={() => setPresenting(true)} title="Present (P)">
              Present
            </button>
          </div>
        </header>
        <Compare />
        <section className="card" aria-labelledby="pov-h">
          <header className="card-h">
            <h2 id="pov-h">Through this seat's eyes</h2>
            <div className="seg" role="group" aria-label="Before or after">
              <button aria-pressed={!after} onClick={() => setAfter(false)}>
                Before
              </button>
              <button aria-pressed={after} disabled={!comparison} onClick={() => setAfter(true)}>
                After
              </button>
            </div>
          </header>
          {frames > 1 && (
            <div className="frames" role="group" aria-label="Frame">
              {Array.from({ length: frames }, (_, i) => (
                <button key={i} aria-pressed={frame === i} onClick={() => setFrame(i)}>
                  Frame {i + 1}
                </button>
              ))}
            </div>
          )}
          <SeatPov after={after} frameIndex={frame} />
        </section>
        <section className="card" aria-labelledby="map-h">
          <header className="card-h">
            <h2 id="map-h">Information Delivery Coverage</h2>
            <div className="seg" role="group" aria-label="Map or table">
              <button aria-pressed={!table} onClick={() => setTable(false)}>
                Map
              </button>
              <button aria-pressed={table} onClick={() => setTable(true)}>
                Table
              </button>
            </div>
          </header>
          {table ? <SeatTable /> : <SeatMap />}
        </section>
        <Inspector />
      </aside>
      {presenting && comparison && (
        <Presenter
          slides={[{ layout: comparison.plans.percept.layout, slideId: slide.id }]}
          companionUrl={deckUrl(scenarioId)}
          onExit={() => setPresenting(false)}
        />
      )}
    </div>
  )
}
