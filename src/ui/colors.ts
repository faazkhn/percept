// Viridis (colour-blind safe, perceptually uniform), sampled at 9 stops.
const VIRIDIS = ['#440154', '#472d7b', '#3b528b', '#2c728e', '#21918c', '#28ae80', '#5ec962', '#addc30', '#fde725']

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** IDC 0..100 → viridis colour (dark purple = information lost, yellow = full story). */
export function idcColor(idc: number): string {
  const t = Math.min(1, Math.max(0, idc / 100)) * (VIRIDIS.length - 1)
  const i = Math.min(VIRIDIS.length - 2, Math.floor(t))
  const f = t - i
  const a = hexToRgb(VIRIDIS[i])
  const b = hexToRgb(VIRIDIS[i + 1])
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * f))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

/** Text colour that stays readable on top of idcColor(idc). */
export const idcInk = (idc: number): string => (idc >= 62 ? '#0b0d10' : '#f5f7fa')

export type Band = 'low' | 'mid' | 'high'
export const band = (idc: number): Band => (idc < 50 ? 'low' : idc < 85 ? 'mid' : 'high')

export const VIRIDIS_GRADIENT = `linear-gradient(90deg, ${VIRIDIS.join(', ')})`
