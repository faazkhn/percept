// Compiled deck + one-page room report, generated in the browser with jsPDF.

import { jsPDF } from 'jspdf'
import type { Comparison, Layout, PlanName, Room } from '@/engine'
import { idcColor } from '../colors'
import { drawSlide, preloadAssets } from '../slide/canvasSlide'

export interface DeckEntry {
  slideId: string
  title: string
  layout: Layout
}

export async function exportDeckPdf(entries: DeckEntry[], name: string, companionUrl?: string) {
  const W = 338.67
  const H = 190.5
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [W, H] })
  const canvas = document.createElement('canvas')
  canvas.width = 1920
  canvas.height = 1080
  let first = true
  for (const e of entries) {
    for (const frame of e.layout.frames) {
      await preloadAssets(frame, e.layout.theme, e.slideId)
      drawSlide(canvas, frame, e.layout.theme, e.slideId, () => undefined)
      if (!first) pdf.addPage([W, H], 'landscape')
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W, H)
      if (first && companionUrl) {
        pdf.setFontSize(9)
        pdf.setTextColor(120)
        pdf.textWithLink('Follow along on your own device (companion deck)', W - 90, H - 5, { url: companionUrl })
      }
      first = false
    }
  }
  pdf.save(`${name} — compiled by Percept.pdf`)
}

/** Mean IDC per seat across slides for one plan. */
export function deckIdc(results: Comparison[], plan: PlanName): number[] {
  if (!results.length) return []
  const n = results[0].plans[plan].idc.length
  return Array.from({ length: n }, (_, i) => results.reduce((a, c) => a + c.plans[plan].idc[i], 0) / results.length)
}

function heatmapImage(room: Room, idc: number[]): string {
  const xs = room.seats.map((s) => s.eye.x)
  const zs = room.seats.map((s) => s.eye.z)
  const minX = Math.min(...xs) - 0.4
  const minZ = Math.min(...zs) - 0.6
  const k = 60
  const c = document.createElement('canvas')
  c.width = Math.ceil((Math.max(...xs) + 0.4 - minX) * k)
  c.height = Math.ceil((Math.max(...zs) + 0.6 - minZ) * k * 0.65)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.font = '600 13px Inter, sans-serif'
  ctx.textAlign = 'center'
  room.seats.forEach((s, i) => {
    const x = (s.eye.x - minX) * k
    const y = (s.eye.z - minZ) * k * 0.65
    ctx.fillStyle = idcColor(idc[i] ?? 0)
    ctx.fillRect(x - 15, y - 15, 30, 30)
    ctx.fillStyle = (idc[i] ?? 0) >= 62 ? '#000' : '#fff'
    ctx.fillText(String(Math.round(idc[i] ?? 0)), x, y + 5)
  })
  ctx.fillStyle = '#6b717a'
  for (const o of room.occluders) ctx.fillRect((o.min.x - minX) * k, (o.min.z - minZ) * k * 0.65, (o.max.x - o.min.x) * k, Math.max(6, (o.max.z - o.min.z) * k * 0.65))
  return c.toDataURL('image/png')
}

/** jsPDF's built-in fonts are WinAnsi only: swap characters they can't draw. */
const pdfSafe = (s: string) =>
  s
    .replace(/→/g, 'to')
    .replace(/[≤]/g, '<=')
    .replace(/[≥]/g, '>=')
    .replace(/[√]/g, 'sqrt')
    .replace(/[^\x00-\xff–—…×•’‘“”€]/g, '?')

export function exportRoomReport(opts: { name: string; room: Room; titles: string[]; results: Comparison[]; companionUrl?: string }) {
  const { name, room, titles, results } = opts
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const M = 14
  let y = 18
  const line = (raw: string, size = 10, color = 40, bold = false) => {
    const text = pdfSafe(raw)
    pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    pdf.setFontSize(size)
    pdf.setTextColor(color)
    const lines = pdf.splitTextToSize(text, 210 - 2 * M) as string[]
    pdf.text(lines, M, y)
    y += lines.length * size * 0.42 + 1.5
  }
  line('Percept room report', 18, 20, true)
  line(`${name} · ${room.name} · ${room.seats.length} seats · ${new Date().toLocaleDateString()}`, 10, 110)
  y += 2
  const before = deckIdc(results, 'original')
  const after = deckIdc(results, 'percept')
  const stat = (v: number[]) => ({ worst: Math.min(...v), mean: v.reduce((a, b) => a + b, 0) / v.length })
  const plans: PlanName[] = ['original', 'share', 'average', 'percept']
  const label: Record<PlanName, string> = { original: 'Original', share: 'Share slides + captions', average: 'Maximise average', percept: 'Percept (compiled)' }
  line('Estimated information availability per seat (mean over the deck)', 12, 20, true)
  const imgW = (210 - 2 * M - 6) / 2
  const b64a = heatmapImage(room, before)
  const b64b = heatmapImage(room, after)
  const props = pdf.getImageProperties(b64a)
  const imgH = Math.min(80, (imgW * props.height) / props.width)
  pdf.setFontSize(9)
  pdf.setTextColor(90)
  pdf.text('Before (original deck)', M, y + 3)
  pdf.text('After (compiled by Percept)', M + imgW + 6, y + 3)
  pdf.addImage(b64a, 'PNG', M, y + 5, imgW, imgH)
  pdf.addImage(b64b, 'PNG', M + imgW + 6, y + 5, imgW, imgH)
  y += imgH + 10
  line('Screen at the top. Numbers are % of the slide information estimated to reach that seat (not comprehension).', 8, 120)
  y += 2
  line('Comparison', 12, 20, true)
  pdf.setFontSize(9)
  const cols = [M, M + 62, M + 92, M + 118, M + 152]
  pdf.setTextColor(110)
  ;['Plan', 'Worst seat', 'Mean', 'Seats worse*', 'Critical losses*'].forEach((h, i) => pdf.text(h, cols[i], y))
  y += 5
  for (const p of plans) {
    const s = stat(deckIdc(results, p))
    const worse = results.reduce((a, c) => a + c.plans[p].seatsWorse, 0)
    const crit = results.reduce((a, c) => a + c.plans[p].criticalLost, 0)
    pdf.setTextColor(p === 'percept' ? 0 : 60)
    pdf.setFont('helvetica', p === 'percept' ? 'bold' : 'normal')
    ;[label[p], `${s.worst.toFixed(0)}%`, `${s.mean.toFixed(0)}%`, p === 'original' ? '—' : String(worse), p === 'original' ? '—' : String(crit)].forEach((t, i) => pdf.text(t, cols[i], y))
    y += 5
  }
  pdf.setFont('helvetica', 'normal')
  line('* summed over slides: seats whose availability dropped by more than 1 point, or that lost a critical element they could access.', 7.5, 130)
  y += 2
  line('What Percept changed (nothing deleted)', 12, 20, true)
  results.forEach((c, i) => {
    if (y > 250) return
    line(`${i + 1}. ${titles[i]} — worst seat ${c.plans.original.worst.toFixed(0)}% → ${c.plans.percept.worst.toFixed(0)}%`, 9.5, 30, true)
    for (const r of c.plans.percept.reasons.slice(0, 3)) line(`• ${r}`, 8.5, 70)
  })
  // Coverage it can't reach + physical fixes (deduplicated across slides).
  const below = results.reduce((a, c) => Math.max(a, c.report?.seatsBelow ?? 0), 0)
  if (below && y < 262) {
    y += 1
    line(`Coverage the slides alone can't reach: up to ${below} seats stay below 85% on some slides.`, 11, 20, true)
    const fixes = new Map<string, number>()
    for (const c of results) for (const s of c.report?.suggestions ?? []) fixes.set(s.text, Math.max(fixes.get(s.text) ?? 0, s.worstAfter ?? 0))
    ;[...fixes.entries()].slice(0, 5).forEach(([t, w]) => line(`• ${t} (re-simulated worst seat ${w.toFixed(0)}%) — needs a person to act`, 8.5, 70))
  }
  y = Math.max(y, 272)
  if (opts.companionUrl) {
    pdf.setFontSize(8)
    pdf.setTextColor(30, 90, 200)
    pdf.textWithLink('Open the companion deck (offer it to the audience before the lecture)', M, y, { url: opts.companionUrl })
    y += 5
  }
  line('Percept estimates whether information physically reaches each seat (visual angle, sightlines, contrast, glare, speech STI). It does not measure comprehension and does not replace assistive technology or accommodations.', 7, 130)
  pdf.save(`${name} — Percept room report.pdf`)
}
