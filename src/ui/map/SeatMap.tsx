import { useMemo, useState } from 'react'
import { useShownIdc, useStore } from '@/state/store'
import { band, idcColor, idcInk, VIRIDIS_GRADIENT } from '../colors'
import './map.css'

// Seats are drawn on a stretched grid (theatre-ticket style): metres → px with separate
// x and z scales, so occluders stay in the right place relative to the seats.
const CELL_PX = 34
const PITCH_X = 0.6
const PITCH_Z = 0.95

export function SeatMap() {
  const room = useStore((s) => s.room)
  const selected = useStore((s) => s.selectedSeat)
  const selectSeat = useStore((s) => s.selectSeat)
  const idc = useShownIdc()
  const [hover, setHover] = useState<number | null>(null)
  const xs = room.seats.map((s) => s.eye.x)
  const zs = room.seats.map((s) => s.eye.z)
  const minX = Math.min(...xs) - PITCH_X
  const maxX = Math.max(...xs) + PITCH_X
  const minZ = Math.min(...zs) - PITCH_Z * 1.6
  const maxZ = Math.max(...zs) + PITCH_Z * 0.8
  const kx = CELL_PX / PITCH_X
  const kz = CELL_PX / PITCH_Z
  const X = (x: number) => (x - minX) * kx
  const Z = (z: number) => (Math.max(minZ, z) - minZ) * kz
  const W = X(maxX)
  const H = Z(maxZ)
  const sc = room.screen
  const cw = CELL_PX * 0.86
  return (
    <div className="seatmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Seat map: estimated information availability per seat">
        <defs>
          <pattern id="hatch-low" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.5)" strokeWidth="1.6" />
          </pattern>
          <pattern id="hatch-mid" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.1" fill="rgba(0,0,0,0.42)" />
          </pattern>
        </defs>
        <rect x={X(sc.center.x - sc.widthM / 2)} y={4} width={sc.widthM * kx} height={5} rx={2.5} fill="#e8eaed" />
        <text x={X(sc.center.x)} y={24} className="sm-label" textAnchor="middle">
          screen · {(Math.min(...zs) - sc.center.z).toFixed(1)} m to row 1
        </text>
        {room.occluders.map((o) => (
          <rect key={o.id} x={X(o.min.x)} y={Z(o.min.z)} width={(o.max.x - o.min.x) * kx} height={Math.max(4, Z(o.max.z) - Z(o.min.z))} rx={3} className={`sm-occ sm-${o.kind}`} />
        ))}
        {room.noise
          .filter((n) => n.on)
          .map((n) => (
            <circle key={n.id} cx={X(Math.max(minX, Math.min(maxX, n.position.x)))} cy={Z(Math.min(maxZ, n.position.z))} r={14} className="sm-noise" />
          ))}
        {room.seats.map((seat, i) => {
          const v = idc?.[i]
          const cx = X(seat.eye.x)
          const cy = Z(seat.eye.z)
          const x = cx - cw / 2
          const y = cy - cw / 2
          const b = v == null ? null : band(v)
          const label = v == null ? `${seat.id}` : `${seat.id}: ${Math.round(v)}% estimated information availability`
          return (
            <g
              key={seat.id}
              className={`sm-seat ${selected === i ? 'is-sel' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={label}
              aria-pressed={selected === i}
              onClick={() => selectSeat(i)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selectSeat(i))}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <rect x={x} y={y} width={cw} height={cw} rx={5} fill={v == null ? '#2a2f37' : idcColor(v)} />
              {b === 'low' && <rect x={x} y={y} width={cw} height={cw} rx={5} fill="url(#hatch-low)" />}
              {b === 'mid' && <rect x={x} y={y} width={cw} height={cw} rx={5} fill="url(#hatch-mid)" />}
              {v != null && (
                <text x={cx} y={cy + 4} textAnchor="middle" className="sm-num" fill={idcInk(v)}>
                  {Math.round(v)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <div className="sm-legend" aria-hidden>
        <span>0%</span>
        <span className="sm-ramp" style={{ background: VIRIDIS_GRADIENT }} />
        <span>100%</span>
        <span className="sm-key">
          <i className="k-low" /> &lt; 50 <i className="k-mid" /> 50–85 <i className="k-high" /> ≥ 85
        </span>
      </div>
      <div className="sm-hover" aria-live="polite">
        {hover != null && idc ? `${room.seats[hover].id} · ${idc[hover].toFixed(0)}% estimated information availability` : 'Click a seat to see the slide through its eyes'}
      </div>
    </div>
  )
}

export function SeatTable() {
  const room = useStore((s) => s.room)
  const evaluation = useStore((s) => s.evaluation)
  const comparison = useStore((s) => s.comparison)
  const selectSeat = useStore((s) => s.selectSeat)
  const slide = useStore((s) => s.slide)
  const [sortAsc, setSortAsc] = useState(true)
  const rows = useMemo(() => {
    if (!evaluation) return []
    const after = comparison?.plans.percept.idc
    return evaluation.seats
      .map((s, i) => ({
        i,
        id: s.seatId,
        before: s.idc,
        after: after?.[i],
        lost: Object.entries(s.elements)
          .filter(([, a]) => a < 0.7)
          .map(([id]) => slide.elements.find((e) => e.id === id)?.kind ?? id),
      }))
      .sort((a, b) => (sortAsc ? a.before - b.before : b.before - a.before))
  }, [evaluation, comparison, sortAsc, slide])
  return (
    <div className="seattable">
      <table>
        <thead>
          <tr>
            <th scope="col">Seat</th>
            <th scope="col">
              <button className="th-sort" onClick={() => setSortAsc((v) => !v)} aria-label="Sort by IDC">
                IDC now {sortAsc ? '↑' : '↓'}
              </button>
            </th>
            <th scope="col">Percept</th>
            <th scope="col">Elements lost now (&lt; 70%)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => selectSeat(r.i)}>
              <th scope="row">{r.id}</th>
              <td>{r.before.toFixed(0)}%</td>
              <td>{r.after != null ? `${r.after.toFixed(0)}%` : '…'}</td>
              <td className="lost">{[...new Set(r.lost)].join(', ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fine">{room.seats.length} seats. Estimated information availability, not comprehension.</p>
    </div>
  )
}
