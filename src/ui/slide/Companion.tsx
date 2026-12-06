import { useEffect, useState } from 'react'
import { layoutOf, loadScenarios } from '@/engine'
import { compiler } from '@/worker/client'
import { decodeDeck, type SharedDeck } from '../share'
import { SlideView } from './SlideView'

/** The companion deck: the compiled frames, readable on a phone. Not counted in IDC. */
export function Companion({ id, data }: { id: string; data?: string }) {
  const [deck, setDeck] = useState<SharedDeck | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (id === 'c' && data) {
      decodeDeck(data).then(setDeck, () => setError("This deck link is damaged or incomplete."))
      return
    }
    const sc = loadScenarios().find((s) => s.id === id)
    if (!sc) return setError("This deck link isn't valid.")
    compiler
      .optimise(sc.room, layoutOf(sc.slide))
      .then((c) => setDeck({ name: sc.slide.title, slides: [{ slideId: sc.slide.id, title: sc.slide.title, layout: c.plans.percept.layout }] }))
  }, [id, data])
  return (
    <main className="companion-page">
      <p className="eyebrow">Percept companion deck</p>
      <h1>{deck?.name ?? (error ? 'Deck not found' : 'Loading…')}</h1>
      {error && <p>{error}</p>}
      {deck && <p className="fine">The slides as compiled for the room. Read along on your own device.</p>}
      {deck?.slides.flatMap((s) =>
        s.layout.frames.map((f, i) => <SlideView key={`${s.slideId}-${i}`} frame={f} theme={s.layout.theme} slideId={s.slideId} label={`${s.title}, frame ${i + 1}`} />),
      )}
      <a href="#/">Made with Percept — every seat deserves the full story</a>
    </main>
  )
}
