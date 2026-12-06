import { useEffect, useMemo, useRef, useState } from 'react'
import { loadScenarios, type ElementKind } from '@/engine'
import { buildRoom, useDeck, withNarration } from '@/state/deck'
import { useStore } from '@/state/store'
import { idcColor } from '../colors'
import { deckIdc, exportDeckPdf, exportRoomReport, type DeckEntry } from '../export/pdf'
import { go } from '../router'
import { encodeDeck } from '../share'
import { Presenter } from '../slide/Presenter'
import { SlideView } from '../slide/SlideView'
import { importPdf } from './pdfImport'
import './test.css'

const SAMPLES = [
  { file: 'physics-lecture.pdf', label: 'Physics lecture (16:9, 6 slides)' },
  { file: 'cs-conference-talk.pdf', label: 'CS conference talk (16:9, 5 slides)' },
  { file: 'dense-student-deck.pdf', label: 'Dense student deck (4:3, 5 slides)' },
]

const ROLE_HELP: Partial<Record<ElementKind, string>> = {
  title: 'title',
  equation: 'equation',
  conclusion: 'conclusion',
  label: 'label',
  body: 'body',
  image: 'image',
}

function Upload() {
  const setDeck = useDeck((s) => s.setDeck)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const load = async (file: File) => {
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return setError('Please choose a PDF. (PowerPoint: File → Export → PDF.)')
    if (file.size > 60 * 1024 * 1024) return setError('That PDF is over 60 MB. Try exporting without embedded video.')
    setError(null)
    setBusy('Reading your slides…')
    try {
      const deck = await importPdf(file, (d, t) => setBusy(`Reading slide ${d} of ${t}…`))
      if (!deck.slides.some((s) => s.elements.length)) throw new Error('No text found — is this a scanned PDF?')
      setDeck(deck.name, deck.slides)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this PDF.')
    } finally {
      setBusy(null)
    }
  }
  const sample = async (f: string) => {
    setBusy('Loading sample…')
    const res = await fetch(`${import.meta.env.BASE_URL}samples/${f}`)
    await load(new File([await res.blob()], f, { type: 'application/pdf' }))
  }
  return (
    <div className="upload">
      <div
        className={`drop ${drag ? 'is-drag' : ''}`}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          const f = e.dataTransfer.files[0]
          if (f) void load(f)
        }}
      >
        <h2>Drop your slides here</h2>
        <p>A PDF export of any deck. It never leaves your browser: parsing, measuring and compiling all happen on this device.</p>
        <button className="primary big" onClick={() => input.current?.click()} disabled={!!busy}>
          {busy ?? 'Choose a PDF'}
        </button>
        <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="samples">
        <p className="fine">No deck handy? Try one of ours:</p>
        {SAMPLES.map((s) => (
          <button key={s.file} onClick={() => sample(s.file)} disabled={!!busy}>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function RoomPicker() {
  const room = useDeck((s) => s.room)
  const setRoom = useDeck((s) => s.setRoom)
  const presets = useMemo(() => loadScenarios(), [])
  const spec = room.kind === 'custom' ? room.spec : { rows: 12, cols: 10, raked: false, screenWidthM: 5 }
  return (
    <fieldset className="roompick">
      <legend>Which room?</legend>
      {presets.map((p) => (
        <label key={p.id} className="radio">
          <input type="radio" name="room" checked={room.kind === 'preset' && room.id === p.id} onChange={() => setRoom({ kind: 'preset', id: p.id })} />
          <span>
            <b>{p.name}</b>
            <small>
              {p.room.seats.length} seats · {p.room.name.toLowerCase()}
            </small>
          </span>
        </label>
      ))}
      <label className="radio">
        <input type="radio" name="room" checked={room.kind === 'custom'} onChange={() => setRoom({ kind: 'custom', spec })} />
        <span>
          <b>Custom room</b>
          <small>describe yours</small>
        </span>
      </label>
      {room.kind === 'custom' && (
        <div className="custom">
          <label>
            Rows <input type="number" min={2} max={30} value={spec.rows} onChange={(e) => setRoom({ kind: 'custom', spec: { ...spec, rows: Math.max(2, Math.min(30, +e.target.value)) } })} />
          </label>
          <label>
            Seats per row <input type="number" min={2} max={24} value={spec.cols} onChange={(e) => setRoom({ kind: 'custom', spec: { ...spec, cols: Math.max(2, Math.min(24, +e.target.value)) } })} />
          </label>
          <label>
            Screen width (m) <input type="number" min={1.5} max={12} step={0.5} value={spec.screenWidthM} onChange={(e) => setRoom({ kind: 'custom', spec: { ...spec, screenWidthM: Math.max(1.5, Math.min(12, +e.target.value)) } })} />
          </label>
          <label className="check">
            <input type="checkbox" checked={spec.raked} onChange={(e) => setRoom({ kind: 'custom', spec: { ...spec, raked: e.target.checked } })} /> Raked (tiered) seating
          </label>
        </div>
      )}
    </fieldset>
  )
}

function DeckMini({ idc }: { idc: number[] }) {
  const roomChoice = useDeck((s) => s.room)
  const room = useMemo(() => buildRoom(roomChoice), [roomChoice])
  const xs = room.seats.map((s) => s.eye.x)
  const zs = room.seats.map((s) => s.eye.z)
  const minX = Math.min(...xs) - 0.4
  const minZ = Math.min(...zs) - 0.6
  const W = (Math.max(...xs) + 0.4 - minX) * 16.7
  const H = (Math.max(...zs) + 0.6 - minZ) * 10.5
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mini" aria-hidden>
      {room.seats.map((s, i) => (
        <rect key={s.id} x={(s.eye.x - minX) * 16.7 - 4.3} y={(s.eye.z - minZ) * 10.5 - 4.3} width={8.6} height={8.6} rx={1.6} fill={idcColor(idc[i] ?? 0)} />
      ))}
    </svg>
  )
}

export function TestPage() {
  const { name, slides, notes, results, progress, toggleCritical, setNote, compile, setDeck } = useDeck()
  const roomChoice = useDeck((s) => s.room)
  const [sel, setSel] = useState(0)
  const [presenting, setPresenting] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const loadCustom = useStore((s) => s.loadCustom)
  const slide = slides[sel]
  const done = slides.length > 0 && slides.every((s) => results[s.id])
  const compiled: DeckEntry[] = done ? slides.map((s) => ({ slideId: s.id, title: s.title, layout: results[s.id].plans.percept.layout })) : []
  const res = done ? slides.map((s) => results[s.id]) : []
  const before = deckIdc(res, 'original')
  const after = deckIdc(res, 'percept')
  const worst = (v: number[]) => (v.length ? Math.min(...v) : 0)
  const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)

  const companion = async () => `${location.origin}${location.pathname}#/deck/c/${await encodeDeck({ name: name ?? 'Deck', slides: compiled })}`

  if (!slides.length)
    return (
      <div className="testpage">
        <nav className="crumbs">
          <a href="#/">Percept</a> / Test your presentation
        </nav>
        <header className="tp-h">
          <h1>Test your presentation</h1>
          <p>See which seats lose which parts of your slides, then download a version compiled for the room.</p>
        </header>
        <Upload />
      </div>
    )

  return (
    <div className="testpage">
      <nav className="crumbs">
        <a href="#/">Percept</a> / Test your presentation / <b>{name}</b>
        <button className="ghost" onClick={() => setDeck('', [])}>
          Load another deck
        </button>
      </nav>
      <div className="tp-grid">
        <ol className="thumbs" aria-label="Slides">
          {slides.map((s, i) => (
            <li key={s.id}>
              <button className={`thumb ${i === sel ? 'is-sel' : ''}`} onClick={() => setSel(i)} aria-current={i === sel}>
                <SlideView frame={s.elements} theme={s.theme} slideId={s.id} label={s.title} />
                <span>
                  {i + 1}. {s.title.slice(0, 40)}
                  {results[s.id] && (
                    <em>
                      {' '}
                      {Math.round(results[s.id].plans.original.worst)} → {Math.round(results[s.id].plans.percept.worst)}
                    </em>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <section className="editor" aria-label="Slide editor">
          {slide && (
            <>
              <div className="editor-h">
                <h2>{slide.title}</h2>
                <p className="fine nomargin">Click any element to mark it critical (orange) — Percept will never let a seat lose it.</p>
              </div>
              <SlideView frame={slide.elements} theme={slide.theme} slideId={slide.id} onElementClick={(e) => toggleCritical(slide.id, e.id)} label={`Editing ${slide.title}`} />
              <ul className="roles">
                {slide.elements.map((e) => (
                  <li key={e.id}>
                    <span className={`kind k-${e.kind}`}>{ROLE_HELP[e.kind] ?? e.kind}</span> {e.content.slice(0, 70)}
                    {(e.critical ?? e.importance >= 4) && <b className="crit"> critical</b>}
                  </li>
                ))}
              </ul>
              <label className="notes">
                <span>What you say on this slide (optional — used to estimate speech and drive captions)</span>
                <textarea value={notes[slide.id] ?? ''} onChange={(e) => setNote(slide.id, e.target.value)} rows={3} placeholder="Paste your speaker notes…" />
              </label>
            </>
          )}
        </section>
        <aside className="side">
          <RoomPicker />
          <button className="primary big wide" onClick={() => compile()} disabled={!!progress}>
            {progress ? `Compiling slide ${progress.done + 1} of ${progress.total}…` : done ? 'Recompile' : 'Compile for this room'}
          </button>
          {done && (
            <div className="results">
              <div className="ba">
                <div>
                  <p className="fine nomargin">Before</p>
                  <DeckMini idc={before} />
                  <p className="num">
                    worst <b>{worst(before).toFixed(0)}%</b> · mean {mean(before).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="fine nomargin">After Percept</p>
                  <DeckMini idc={after} />
                  <p className="num">
                    worst <b className="acc">{worst(after).toFixed(0)}%</b> · mean {mean(after).toFixed(0)}%
                  </p>
                </div>
              </div>
              <p className="fine">
                Seats made worse on any slide: <b>{res.reduce((a, c) => a + c.plans.percept.seatsWorse, 0)}</b>. Maximise-average would have made{' '}
                <b>{res.reduce((a, c) => a + c.plans.average.seatsWorse, 0)}</b> seat-slides worse.
              </p>
              <div className="actions">
                <button onClick={() => setPresenting('yes')}>Present</button>
                <button
                  disabled={exporting}
                  onClick={async () => {
                    setExporting(true)
                    try {
                      await exportDeckPdf(compiled, name ?? 'Deck', await companion())
                    } finally {
                      setExporting(false)
                    }
                  }}
                >
                  Download compiled deck
                </button>
                <button
                  onClick={async () =>
                    exportRoomReport({ name: name ?? 'Deck', room: buildRoom(roomChoice), titles: slides.map((s) => s.title), results: res, companionUrl: await companion() })
                  }
                >
                  Download room report
                </button>
                <button
                  onClick={() => {
                    loadCustom(buildRoom(roomChoice), withNarration(slide, notes[slide.id]))
                    go('/room')
                  }}
                >
                  Open slide {sel + 1} in the 3D room
                </button>
              </div>
            </div>
          )}
          {done && slide && results[slide.id] && (
            <div className="slide-after">
              <p className="fine nomargin">Slide {sel + 1}, compiled</p>
              {results[slide.id].plans.percept.layout.frames.map((f, i) => (
                <SlideView key={i} frame={f} theme={results[slide.id].plans.percept.layout.theme} slideId={slide.id} label={`Compiled frame ${i + 1}`} />
              ))}
              <ol className="reasons">
                {results[slide.id].plans.percept.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </div>
          )}
        </aside>
      </div>
      {presenting && done && (
        <PresenterWithLink slides={compiled} onExit={() => setPresenting(null)} makeLink={companion} />
      )}
    </div>
  )
}

function PresenterWithLink({ slides, onExit, makeLink }: { slides: DeckEntry[]; onExit: () => void; makeLink: () => Promise<string> }) {
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => void makeLink().then(setLink), [makeLink])
  return <Presenter slides={slides} companionUrl={link ?? location.href} onExit={onExit} />
}

