import { useEffect, useState } from 'react'
import { layoutOf, loadScenarios, type Layout } from '@/engine'
import { compiler } from '@/worker/client'
import { SlideView } from './SlideView'

/** The companion deck: the compiled frames, readable on a phone. Not counted in IDC. */
export function Companion({ scenarioId }: { scenarioId: string }) {
  const sc = loadScenarios().find((s) => s.id === scenarioId)
  const [layout, setLayout] = useState<Layout | null>(null)
  useEffect(() => {
    if (!sc) return
    compiler.optimise(sc.room, layoutOf(sc.slide)).then((c) => setLayout(c.plans.percept.layout))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId])
  if (!sc) return <main className="companion-page"><p>This deck link isn't valid.</p></main>
  return (
    <main className="companion-page">
      <p className="eyebrow">Percept companion deck</p>
      <h1>{sc.slide.title}</h1>
      <p className="fine">The same slides, compiled for {sc.room.name.toLowerCase()}. Read along on your own device.</p>
      {(layout ?? layoutOf(sc.slide)).frames.map((f, i) => (
        <SlideView key={i} frame={f} theme={(layout ?? layoutOf(sc.slide)).theme} slideId={sc.slide.id} label={`Frame ${i + 1}`} />
      ))}
      <a href="#/">Made with Percept — every seat deserves the full story</a>
    </main>
  )
}
