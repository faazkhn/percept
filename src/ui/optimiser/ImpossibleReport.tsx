import { useEffect, useRef } from 'react'
import { applyChange, type ImpossibleReport as Report } from '@/engine'
import { useStore } from '@/state/store'

export function ImpossibleReport({ report, onClose }: { report: Report; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const editRoom = useStore((s) => s.editRoom)
  const selectSeat = useStore((s) => s.selectSeat)
  const room = useStore((s) => s.room)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="report"
      // Close only on user intent; the effect cleanup closes silently (StrictMode remounts).
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-labelledby="rep-h"
    >
      <header>
        <h2 id="rep-h">What the slides alone can't fix</h2>
        <p className="lede">
          After compiling, <b>{report.seatsBelow}</b> seat{report.seatsBelow === 1 ? '' : 's'} still receive less than {report.target}% of the estimated information. Percept won't fake it: here is
          what each one still loses and why.
        </p>
      </header>
      <div className="rep-body">
        <ul className="rep-seats">
          {report.seats.map((s) => (
            <li key={s.seatId}>
              <button
                className="seat-pill"
                onClick={() => {
                  selectSeat(room.seats.findIndex((x) => x.id === s.seatId))
                  onClose()
                }}
              >
                {s.seatId} · {Math.round(s.idc)}%
              </button>
              <ul>
                {s.lost.slice(0, 4).map((l) => (
                  <li key={l.id}>
                    <b>{l.kind}</b> {Math.round(l.availability * 100)}% — {l.reason}
                  </li>
                ))}
                {s.lost.length > 4 && <li className="fine">+ {s.lost.length - 4} more</li>}
              </ul>
            </li>
          ))}
        </ul>
        <div className="rep-fixes">
          <h3>Physical changes that would help</h3>
          <p className="fine">Each one was re-simulated on the compiled deck. These need a person to act.</p>
          {report.suggestions.length ? (
            <ol>
              {report.suggestions.map((sg, i) => (
                <li key={i}>
                  <span>{sg.text}</span>
                  <span className="after">worst seat → {sg.worstAfter != null ? Math.round(sg.worstAfter) : '?'}%</span>
                  <button
                    onClick={() => {
                      editRoom((r) => applyChange(r, sg.change))
                      onClose()
                    }}
                  >
                    Try it
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p>No single change we model raises the worst seat. A seating change or a second screen is needed.</p>
          )}
        </div>
      </div>
      <footer>
        <button className="primary" onClick={onClose} autoFocus>
          Back to the room
        </button>
      </footer>
    </dialog>
  )
}
