import { useEffect, useState } from 'react'
import { layoutOf, loadScenarios, type Comparison } from '@/engine'
import type { SeatInfo } from '@/state/store'
import { compiler, engine } from '@/worker/client'
import { PovStage } from '../pov/SeatPov'
import { go } from '../router'
import './landing.css'

const sc = loadScenarios()[0] // the pillar hall
const FRONT = 'R1-C6'
const BACK = 'R11-C3'

/** Two seats, same slide, same moment — numbers from the engine. */
function Hero() {
  const [cmp, setCmp] = useState<Comparison | null>(null)
  const [front, setFront] = useState<SeatInfo | null>(null)
  const [back, setBack] = useState<SeatInfo | null>(null)
  const [after, setAfter] = useState(false)
  const fi = sc.room.seats.findIndex((s) => s.id === FRONT)
  const bi = sc.room.seats.findIndex((s) => s.id === BACK)
  useEffect(() => {
    const orig = layoutOf(sc.slide)
    compiler.optimise(sc.room, orig).then(async (c) => {
      setCmp(c)
      const layouts = [orig, c.plans.percept.layout]
      setFront(await engine.seat(sc.room, layouts, fi))
      setBack(await engine.seat(sc.room, layouts, bi))
    })
  }, [fi, bi])
  useEffect(() => {
    if (!cmp) return
    const t = setInterval(() => setAfter((a) => !a), 3600)
    return () => clearInterval(t)
  }, [cmp])
  const layout = after && cmp ? cmp.plans.percept.layout : layoutOf(sc.slide)
  const k = after && cmp ? 1 : 0
  const idc = (i: number) => (cmp ? (after ? cmp.plans.percept.idc[i] : cmp.plans.original.idc[i]) : null)
  const card = (label: string, i: number, info: SeatInfo | null) => (
    <figure className="hero-pov">
      {info ? (
        <PovStage room={sc.room} seatIdx={i} frame={layout.frames[0]} theme={layout.theme} slideId={sc.slide.id} avail={info.layouts[k]?.[0]} info={info} />
      ) : (
        <div className="pov-stage skeleton" />
      )}
      <figcaption>
        <span>{label}</span>
        <b>{idc(i) != null ? `${Math.round(idc(i)!)}%` : '…'}</b>
      </figcaption>
    </figure>
  )
  return (
    <div className="hero-visual" aria-label="The same slide seen from the front row and from the back corner">
      <div className="hero-tag" aria-live="polite">
        {after ? 'Compiled for this room' : 'The slide as designed'}
      </div>
      <div className="hero-pair">
        {card('Front row', fi, front)}
        {card('Back, behind the pillar', bi, back)}
      </div>
      <p className="fine">Estimated share of the slide's information reaching each seat. Same slide, same room, two seats.</p>
    </div>
  )
}

export function Landing() {
  return (
    <main className="landing">
      <nav className="land-nav">
        <span className="brand">Percept</span>
        <a href="https://github.com/faazkhn/percept" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </nav>
      <section className="land-hero">
        <div className="land-copy">
          <h1>Every seat deserves the full story.</h1>
          <p className="lede">
            A website adapts to your screen. A lecture hall doesn't adapt to your seat. Percept measures how much of each slide, and of what's said, reaches every seat. Then it
            rewrites the slides for that room until the worst seat gets the most it can, without making any seat worse.
          </p>
          <div className="entry">
            <button className="entry-card primary-card" onClick={() => go('/room')}>
              <b>Break the room</b>
              <span>Five real-world rooms. Drag a pillar, move the sun, switch on the AC, and watch the seats lose the lecture and get it back.</span>
            </button>
            <button className="entry-card" onClick={() => go('/test')}>
              <b>Test your presentation</b>
              <span>Drop in a PDF, pick a room, see who you're losing. Then present or download the version compiled for that room.</span>
            </button>
          </div>
        </div>
        <Hero />
      </section>
      <section className="how">
        <div>
          <h2>Measure</h2>
          <p>
            <b>Information Delivery Coverage</b>, per seat and per element: the angle text makes at your eye, sightlines past pillars and heads, contrast under room light and
            sun glare, and speech intelligibility (STI) from noise and reverberation.
          </p>
        </div>
        <div>
          <h2>Repair</h2>
          <p>Move, enlarge, split into frames, switch to high contrast, add captions where they can be seen. Nothing on the slide is ever deleted.</p>
        </div>
        <div>
          <h2>Never worse</h2>
          <p>
            It raises the worst seat first, and it can't make any seat worse or take away a key element anyone could already see. If the room can't be fixed with slides
            alone, it says so, and says what would fix it.
          </p>
        </div>
      </section>
      <footer className="land-foot">
        <p>Estimated physical delivery, not comprehension. Runs entirely in your browser: no accounts, no uploads, no cameras pointed at the audience.</p>
      </footer>
    </main>
  )
}
