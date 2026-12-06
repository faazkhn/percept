import { useEffect, useMemo, useRef, useState } from 'react'
import { captionElement, type Layout, type SlideElement } from '@/engine'
import { SlideView } from './SlideView'
import './presenter.css'

// Minimal Web Speech API typing (Chrome exposes it as webkitSpeechRecognition).
interface Recognition {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition
const SpeechRecognition: RecognitionCtor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition

const shortUrl = (u: string) => {
  const s = u.replace(/^https?:\/\//, '')
  return s.length > 56 ? `${s.slice(0, 52)}…` : s
}

/** Split narration into one chunk per frame, on sentence boundaries. */
function chunks(text: string, n: number): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()) ?? [text]
  const per = Math.ceil(sentences.length / n)
  return Array.from({ length: n }, (_, i) => sentences.slice(i * per, (i + 1) * per).join(' '))
}

export interface PresenterSlide {
  layout: Layout
  slideId: string
}

export function Presenter({ slides, companionUrl, onExit }: { slides: PresenterSlide[]; companionUrl: string; onExit: () => void }) {
  const [frame, setFrame] = useState(0)
  const [mode, setMode] = useState<'transcript' | 'live' | 'off'>('transcript')
  const [live, setLive] = useState('')
  const [liveError, setLiveError] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  // Every frame of every slide, in order, with its share of that slide's narration.
  const flat = useMemo(
    () =>
      slides.flatMap(({ layout, slideId }) => {
        const narration = layout.frames.flat().find((e) => e.kind === 'speech')?.content ?? ''
        const script = chunks(narration, layout.frames.length)
        return layout.frames.map((f, i) => ({ frame: f, theme: layout.theme, slideId, narration, script: script[i] }))
      }),
    [slides],
  )
  const n = flat.length
  const cur = flat[frame]
  const narration = cur.narration

  useEffect(() => {
    root.current?.requestFullscreen?.().catch(() => undefined)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') setFrame((f) => Math.min(n - 1, f + 1))
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') setFrame((f) => Math.max(0, f - 1))
      if (e.key === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKey)
    const onFs = () => !document.fullscreenElement && onExit()
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFs)
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  }, [n, onExit])

  useEffect(() => {
    if (mode !== 'live' || !SpeechRecognition) return
    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    let stopped = false
    rec.onresult = (e) => {
      let text = ''
      for (let i = Math.max(0, e.results.length - 3); i < e.results.length; i++) text += e.results[i][0].transcript + ' '
      setLive(text.trim().split(' ').slice(-22).join(' '))
    }
    rec.onerror = (e) => setLiveError(e.error === 'not-allowed' ? 'Microphone permission denied — using the transcript instead.' : `Live captions stopped (${e.error}).`)
    rec.onend = () => !stopped && rec.start() // Chrome ends sessions after silence; keep listening
    rec.start()
    return () => {
      stopped = true
      rec.stop()
    }
  }, [mode])

  const captionText = mode === 'live' && !liveError ? live || 'Listening…' : cur.script
  const base = cur.frame
  const hasPlannedCaption = base.some((e) => e.kind === 'caption')
  const shown: SlideElement[] =
    mode === 'off'
      ? base.filter((e) => e.kind !== 'caption')
      : hasPlannedCaption
        ? base.map((e) => (e.kind === 'caption' ? { ...e, content: captionText } : e))
        : narration
          ? [...base, { ...captionElement('bottom', captionText) }]
          : base

  return (
    <div className="presenter" ref={root} onClick={() => setFrame((f) => Math.min(n - 1, f + 1))}>
      <div className="pres-slide">
        <SlideView frame={shown} theme={cur.theme} slideId={cur.slideId} label={`Frame ${frame + 1} of ${n}`} />
        {frame === 0 && (
          <a className="companion" href={companionUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            Follow along on your device: <b>{shortUrl(companionUrl)}</b>
          </a>
        )}
      </div>
      <div className="pres-bar" onClick={(e) => e.stopPropagation()}>
        <span>
          Frame {frame + 1} / {n} · ← → to move · Esc to exit
        </span>
        <div className="seg" role="group" aria-label="Captions">
          <button aria-pressed={mode === 'transcript'} onClick={() => setMode('transcript')}>
            Transcript captions
          </button>
          <button aria-pressed={mode === 'live'} disabled={!SpeechRecognition} title={SpeechRecognition ? 'Uses the Web Speech API' : 'Live captions need Chrome'} onClick={() => (setLiveError(null), setMode('live'))}>
            Live captions
          </button>
          <button aria-pressed={mode === 'off'} onClick={() => setMode('off')}>
            Off
          </button>
        </div>
        {mode === 'live' && <span className="fine nomargin">{liveError ?? "Chrome's speech recognition may process audio on Google's servers."}</span>}
      </div>
    </div>
  )
}
