import { latexToPlain } from '../slide/theme'
import { bestByElement, limitingFactor } from '../pov/SeatPov'
import { useStore } from '@/state/store'

const pct = (a: number | undefined) => (a == null ? '…' : `${Math.round(a * 100)}%`)

export function Inspector() {
  const room = useStore((s) => s.room)
  const seatIdx = useStore((s) => s.selectedSeat)
  const info = useStore((s) => s.seatInfo)
  const evaluation = useStore((s) => s.evaluation)
  const comparison = useStore((s) => s.comparison)
  const original = useStore((s) => s.original)
  if (seatIdx == null || !room.seats[seatIdx]) return null
  const seat = room.seats[seatIdx]
  const before = info ? bestByElement(info.layouts[0]) : null
  const after = info && info.layouts[1] ? bestByElement(info.layouts[1]) : null
  const idcBefore = evaluation?.seats[seatIdx]?.idc
  const idcAfter = comparison?.plans.percept.idc[seatIdx]
  const content = original.frames[0].filter((e) => e.kind !== 'caption')
  const speechNow = info?.speech
  return (
    <section className="card inspector" aria-labelledby="insp-h">
      <header className="card-h">
        <h2 id="insp-h">Seat {seat.id}</h2>
        <p className="big-delta">
          <span>{idcBefore != null ? Math.round(idcBefore) : '…'}%</span>
          <span className="arrow" aria-hidden>
            →
          </span>
          <strong>{idcAfter != null ? `${Math.round(idcAfter)}%` : '…'}</strong>
          <span className="sr-only">estimated information availability before and after Percept</span>
        </p>
      </header>
      <table className="insp-table">
        <thead>
          <tr>
            <th scope="col">Element</th>
            <th scope="col">Weight</th>
            <th scope="col">Before</th>
            <th scope="col">After</th>
            <th scope="col">Main loss before</th>
          </tr>
        </thead>
        <tbody>
          {content.map((e) => {
            const b = before?.get(e.id)
            const a = after?.get(e.id)
            const speechAfter =
              e.kind === 'speech' && info?.layouts[1]
                ? Math.max(
                    speechNow?.availability ?? 0,
                    ...info.layouts[1].flat().filter((x) => x.element.kind === 'caption').map((x) => x.a),
                  )
                : undefined
            const bv = b?.a
            const av = e.kind === 'speech' ? speechAfter : a?.a
            const up = bv != null && av != null && av > bv + 0.02
            const text = e.kind === 'equation' ? latexToPlain(e.content) : e.content
            return (
              <tr key={e.id}>
                <th scope="row" title={text}>
                  <span className={`kind k-${e.kind}`}>{e.kind}</span>
                  <span className="txt">{text}</span>
                </th>
                <td>{e.importance}</td>
                <td className={bv != null && bv < 0.7 ? 'bad' : ''}>{pct(bv)}</td>
                <td className={up ? 'good' : av != null && av < 0.7 ? 'bad' : ''}>{pct(av)}</td>
                <td className="why">{b ? (e.kind === 'speech' ? `STI ${speechNow?.sti.toFixed(2)}` : limitingFactor(b)) : '…'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="fine">Availability = legibility × visible fraction × contrast × viewing angle × glare. Accessible at ≥ 70%.</p>
    </section>
  )
}
