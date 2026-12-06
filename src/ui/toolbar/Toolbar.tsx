import { edits, useStore } from '@/state/store'
import './toolbar.css'

const hh = (t: number) => `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`

export function Toolbar() {
  const room = useStore((s) => s.room)
  const scenarios = useStore((s) => s.scenarios)
  const scenarioId = useStore((s) => s.scenarioId)
  const loadScenario = useStore((s) => s.loadScenario)
  const editRoom = useStore((s) => s.editRoom)
  const reset = useStore((s) => s.reset)
  const selectedOccluder = useStore((s) => s.selectedOccluder)
  const selectOccluder = useStore((s) => s.selectOccluder)
  const ac = room.noise.find((n) => n.id === 'ac')
  const lightsOn = room.lights.some((l) => l.on)
  const hasBlinds = room.windows.some((w) => w.hasBlinds)
  const blindsDown = room.windows.some((w) => w.blindsDown)
  return (
    <div className="toolbar" role="toolbar" aria-label="Break the room">
      <label className="tb-field tb-scenario">
        <span>Scenario</span>
        <select value={scenarioId} onChange={(e) => loadScenario(e.target.value)}>
          {scenarioId === 'custom' && <option value="custom">Your presentation</option>}
          {scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="tb-group">
        <button
          onClick={() => {
            editRoom(edits.addPillar)
            setTimeout(() => selectOccluder(useStore.getState().room.occluders.at(-1)?.id ?? null))
          }}
        >
          Add pillar
        </button>
        <button
          onClick={() => {
            editRoom(edits.addPerson)
            setTimeout(() => selectOccluder(useStore.getState().room.occluders.at(-1)?.id ?? null))
          }}
        >
          Add standing person
        </button>
        {selectedOccluder && (
          <button className="danger" onClick={() => (editRoom((r) => edits.removeOccluder(r, selectedOccluder)), selectOccluder(null))}>
            Remove selected
          </button>
        )}
      </div>
      <label className="tb-field">
        <span>
          Time <b>{hh(room.timeOfDay)}</b>
        </span>
        <input type="range" min={8} max={18} step={0.25} value={room.timeOfDay} onChange={(e) => editRoom((r) => (r.timeOfDay = +e.target.value))} />
      </label>
      <label className="tb-field">
        <span>
          AC <b>{ac?.on ? `${ac.levelDbAt1m} dB` : 'off'}</b>
        </span>
        <input type="range" min={40} max={80} step={1} value={ac?.on ? ac.levelDbAt1m : 40} onChange={(e) => editRoom((r) => edits.setAc(r, +e.target.value))} />
      </label>
      <label className="tb-field">
        <span>
          Reverb <b>{room.rt60S.toFixed(1)} s</b>
        </span>
        <input type="range" min={0.3} max={2.5} step={0.1} value={room.rt60S} onChange={(e) => editRoom((r) => (r.rt60S = +e.target.value))} />
      </label>
      <div className="tb-group">
        <button aria-pressed={lightsOn} onClick={() => editRoom((r) => r.lights.forEach((l) => (l.on = !lightsOn)))}>
          Lights {lightsOn ? 'on' : 'off'}
        </button>
        <button aria-pressed={room.talker.micOn} disabled={!room.talker.hasMic} title={room.talker.hasMic ? '' : 'This room has no mic'} onClick={() => editRoom((r) => (r.talker.micOn = !r.talker.micOn))}>
          Mic {room.talker.hasMic ? (room.talker.micOn ? 'on' : 'off') : 'n/a'}
        </button>
        {hasBlinds && (
          <button aria-pressed={blindsDown} onClick={() => editRoom((r) => r.windows.forEach((w) => w.hasBlinds && (w.blindsDown = !blindsDown)))}>
            Blinds {blindsDown ? 'down' : 'up'}
          </button>
        )}
        <button className="ghost" onClick={reset} title="Reset the room (R)">
          Reset
        </button>
      </div>
    </div>
  )
}
