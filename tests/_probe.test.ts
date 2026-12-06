import { test } from 'vitest'
import { evaluateLayout, prepareRoom } from '@/engine/perception'
import { flatRoom } from '@/engine/room'
import { layoutOf } from '@/engine/slide'
import { SAMPLE_SLIDES } from '@/engine/slides'
test('probe', () => {
  const room = flatRoom(12, 10)
  const pr = prepareRoom(room)
  for (const s of SAMPLE_SLIDES) {
    const ev = evaluateLayout(pr, layoutOf(s))
    const rows = [1, 4, 8, 12].map((r) => {
      const xs = ev.seats.filter((_, i) => room.seats[i].row === r)
      const m = xs.reduce((a, b) => a + b.idc, 0) / xs.length
      return `R${r}=${m.toFixed(0)}`
    })
    const back = ev.seats[ev.seats.length - 5]
    console.log(s.id, 'worst', ev.worst.toFixed(1), 'mean', ev.mean.toFixed(1), rows.join(' '), 'sti', back.sti.toFixed(2), JSON.stringify(Object.fromEntries(Object.entries(back.elements).map(([k, v]) => [k, +v.toFixed(2)]))))
  }
})
