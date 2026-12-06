import { useMemo } from 'react'
import { ACCESSIBLE_THRESHOLD, STI_UNCERTAINTY, type Room, type SlideElement, type Theme } from '@/engine'
import { useStore, type SeatInfo } from '@/state/store'
import { SlideView, type ElementEffect } from '../slide/SlideView'
import './pov.css'

type Avail = SeatInfo['layouts'][number][number][number]

/** Best availability per element across frames (an element is delivered once). */
export function bestByElement(frames: Avail[][]): Map<string, Avail> {
  const m = new Map<string, Avail>()
  for (const f of frames) for (const a of f) if (!m.has(a.element.id) || a.a > m.get(a.element.id)!.a) m.set(a.element.id, a)
  return m
}

export function limitingFactor(a: Avail): string {
  if (a.element.kind === 'speech') return 'speech intelligibility'
  const f: [string, number][] = [
    ['too small', a.legibility],
    ['blocked', a.visible],
    ['glare', a.glare],
    ['low contrast', a.contrast],
    ['steep angle', a.angle],
  ]
  const [name, v] = f.sort((x, y) => x[1] - y[1])[0]
  return v >= 0.95 ? '—' : name
}

function StiBar({ sti, viaCaptions }: { sti: number; viaCaptions: boolean }) {
  const pct = (x: number) => `${Math.max(0, Math.min(1, x)) * 100}%`
  const label = sti >= 0.6 ? 'good' : sti >= 0.45 ? 'fair' : sti >= 0.3 ? 'poor' : 'bad'
  return (
    <div className="sti">
      <div className="sti-head">
        <span>Speech</span>
        <span className="sti-val">
          STI {sti.toFixed(2)} ± {STI_UNCERTAINTY.toFixed(2)} · {label}
          {viaCaptions ? ' · captions recover it' : ''}
        </span>
      </div>
      <div className="sti-track" role="meter" aria-valuemin={0} aria-valuemax={1} aria-valuenow={Number(sti.toFixed(2))} aria-label="Estimated speech transmission index">
        <span className="sti-zone" style={{ left: pct(0.3), width: pct(0.3) }} />
        <span className="sti-band" style={{ left: pct(sti - STI_UNCERTAINTY), width: pct(2 * STI_UNCERTAINTY) }} />
        <span className="sti-dot" style={{ left: pct(sti) }} />
        <span className="sti-tick" style={{ left: pct(0.3) }}>0.3</span>
        <span className="sti-tick" style={{ left: pct(0.6) }}>0.6</span>
      </div>
    </div>
  )
}


/** The slide as one seat sees it: blur, wash-out, silhouettes, glare and perspective. */
export function PovStage({
  room,
  seatIdx,
  frame,
  theme,
  slideId,
  avail,
  info,
}: {
  room: Room
  seatIdx: number
  frame: SlideElement[]
  theme: Theme
  slideId: string
  avail: Avail[] | undefined
  info: SeatInfo | null
}) {
  const effects = useMemo(() => {
    const fx: Record<string, ElementEffect> = {}
    for (const a of avail ?? []) {
      if (a.element.kind === 'speech') continue
      fx[a.element.id] = {
        blurCqh: (1 - a.legibility) * 1.1,
        wash: Math.min(0.85, (1 - a.contrast) * 0.75 + (1 - a.angle) * 0.4),
      }
    }
    return fx
  }, [avail])
  const seat = room.seats[seatIdx]
  const sc = room.screen.center
  const dx = seat.eye.x - sc.x
  const dz = seat.eye.z - sc.z
  const dist = Math.hypot(dx, dz, sc.y - seat.eye.y)
  const hDeg = (Math.atan2(dx, dz) * 180) / Math.PI
  const vDeg = (Math.atan2(sc.y - seat.eye.y, Math.hypot(dx, dz)) * 180) / Math.PI
  const scale = Math.max(0.62, Math.min(1, 6 / dist))
  return (
      <div className="pov-stage" style={{ perspective: '900px' }}>
        <div
          className="pov-tilt"
          style={{ transform: `scale(${scale}) rotateY(${(-hDeg * 0.55).toFixed(1)}deg) rotateX(${(vDeg * 0.35).toFixed(1)}deg)` }}
        >
          <SlideView frame={frame} theme={theme} slideId={slideId} effects={effects} label={`Slide as seen from ${seat.id}`}>
            <svg className="overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden>
              <defs>
                <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="0.006" />
                </filter>
                <radialGradient id="glare-g">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </radialGradient>
              </defs>
              {info?.glare.flatMap((row, r) =>
                row.map((g, c) =>
                  g ? <ellipse key={`g${r}-${c}`} cx={(c + 0.5) / row.length} cy={(r + 0.5) / info.glare.length} rx={1.6 / row.length} ry={1.6 / info.glare.length} fill="url(#glare-g)" /> : null,
                ),
              )}
              {info?.silhouettes.map((s, i) =>
                s.points ? (
                  <polygon key={i} points={s.points.map((p) => p.join(',')).join(' ')} fill="#0d0f13" opacity={0.96} />
                ) : s.circle ? (
                  <ellipse key={i} cx={s.circle.u} cy={s.circle.v} rx={s.circle.ru} ry={s.circle.rv} fill="#0d0f13" opacity={0.93} filter="url(#soft)" />
                ) : null,
              )}
            </svg>
          </SlideView>
        </div>
      </div>
  )
}

export function SeatPov({ after, frameIndex }: { after: boolean; frameIndex: number }) {
  const room = useStore((s) => s.room)
  const slide = useStore((s) => s.slide)
  const original = useStore((s) => s.original)
  const comparison = useStore((s) => s.comparison)
  const seatIdx = useStore((s) => s.selectedSeat)
  const info = useStore((s) => s.seatInfo)
  const useAfter = after && !!comparison && (info?.layouts.length ?? 0) > 1
  const layout = useAfter ? comparison!.plans.percept.layout : original
  const fi = Math.min(frameIndex, layout.frames.length - 1)
  const frame: SlideElement[] = layout.frames[fi]
  const avail = info?.layouts[useAfter ? 1 : 0]?.[fi]

  if (seatIdx == null || !room.seats[seatIdx]) {
    return (
      <div className="pov pov-empty">
        <SlideView frame={frame} theme={layout.theme} slideId={slide.id} label="Slide as designed" />
        <p>Select a seat on the map or in the room to see the slide through its eyes.</p>
      </div>
    )
  }
  const seat = room.seats[seatIdx]
  const sc = room.screen.center
  const dx = seat.eye.x - sc.x
  const dz = seat.eye.z - sc.z
  const dist = Math.hypot(dx, dz, sc.y - seat.eye.y)
  const hDeg = (Math.atan2(dx, dz) * 180) / Math.PI
  const speechA = avail ? info?.layouts[useAfter ? 1 : 0].flat().find((a) => a.element.kind === 'speech') : undefined
  const captionA = info?.layouts[useAfter ? 1 : 0]?.flat().filter((a) => a.element.kind === 'caption').reduce((m, a) => Math.max(m, a.a), 0) ?? 0
  const sti = info?.speech.sti ?? 0
  const lost = avail?.filter((a) => a.element.kind !== 'caption' && a.element.kind !== 'speech' && a.a < ACCESSIBLE_THRESHOLD).length ?? 0
  return (
    <div className="pov">
      <PovStage room={room} seatIdx={seatIdx} frame={frame} theme={layout.theme} slideId={slide.id} avail={avail} info={info} />
      <StiBar sti={sti} viaCaptions={!!speechA && captionA > (info?.speech.availability ?? 0)} />
      <p className="pov-meta">
        {seat.id} · {dist.toFixed(1)} m from the screen · {Math.abs(hDeg).toFixed(0)}° off-axis · {lost} element{lost === 1 ? '' : 's'} below 70% in this view
      </p>
    </div>
  )
}
