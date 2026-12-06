// PDF → slides, entirely in the browser (SPEC §5.1). Text items are grouped into lines, lines into
// blocks; each block becomes an element with a role guessed from size, position and content.

import * as pdfjs from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { DEFAULT_IMPORTANCE, type ElementKind, type Slide, type SlideElement } from '@/engine'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

const MAX_PAGES = 40
const CAP_RATIO = 0.7 // cap height / font size for typical sans fonts

interface Item {
  str: string
  x: number
  y: number // top, page units, y down
  w: number
  size: number
}
interface Line {
  items: Item[]
  x: number
  y: number
  w: number
  size: number
}
interface Block {
  lines: Line[]
  x: number
  y: number
  w: number
  h: number
  size: number
  text: string
}

const MATH = /[=∑∫√≤≥≠±∞∂∇∈∉⊂⊆∀∃→⇒αβγδεζηθλμνξπρστφχψωΔΣΠΩ^_]|\b(sin|cos|log|lim|exp)\b/

function toLines(items: Item[]): Line[] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x)
  const lines: Line[] = []
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) < 0.5 * Math.max(l.size, it.size) && Math.abs(l.size - it.size) < 0.35 * l.size)
    if (line) {
      line.items.push(it)
      line.x = Math.min(line.x, it.x)
      line.w = Math.max(line.x + line.w, it.x + it.w) - line.x
    } else lines.push({ items: [it], x: it.x, y: it.y, w: it.w, size: it.size })
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x)
  return lines.sort((a, b) => a.y - b.y || a.x - b.x)
}

function toBlocks(lines: Line[]): Block[] {
  const blocks: Block[] = []
  for (const l of lines) {
    const text = l.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim()
    if (!text) continue
    const prev = blocks.find((b) => {
      const last = b.lines[b.lines.length - 1]
      const gap = l.y - (last.y + last.size)
      const overlapX = Math.min(b.x + b.w, l.x + l.w) - Math.max(b.x, l.x)
      return gap >= -0.2 * l.size && gap < 1.2 * l.size && Math.abs(last.size - l.size) < 0.2 * l.size && overlapX > 0 && !/^[•▪◦\-–]\s/.test(text)
    })
    if (prev) {
      prev.lines.push(l)
      prev.x = Math.min(prev.x, l.x)
      prev.w = Math.max(prev.x + prev.w, l.x + l.w) - prev.x
      prev.h = l.y + l.size - prev.y
      prev.text += ' ' + text
    } else blocks.push({ lines: [l], x: l.x, y: l.y, w: l.w, h: l.size, size: l.size, text })
  }
  return blocks
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Image placements from the operator list, tracking the current transform matrix. */
async function imageRects(page: pdfjs.PDFPageProxy, H: number): Promise<Rect[]> {
  const ops = await page.getOperatorList()
  const OPS = pdfjs.OPS
  const stack: number[][] = []
  let m = [1, 0, 0, 1, 0, 0]
  const mul = (a: number[], b: number[]) => [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ]
  const rects: Rect[] = []
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i]
    if (fn === OPS.save) stack.push(m)
    else if (fn === OPS.restore) m = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (fn === OPS.transform) m = mul(m, ops.argsArray[i] as number[])
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]]
      const ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]]
      const x = Math.min(...xs)
      const y = H - Math.max(...ys)
      const w = Math.max(...xs) - x
      const h = Math.max(...ys) - Math.min(...ys)
      if (w > 8 && h > 8) rects.push({ x, y, w, h })
    }
  }
  return rects
}

const overlaps = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad

function roleOf(b: Block, i: number, blocks: Block[], images: Rect[], H: number): ElementKind {
  const maxSize = Math.max(...blocks.map((x) => x.size))
  if (i === blocks.findIndex((x) => x.size === maxSize) && b.y < H * 0.3) return 'title'
  if (/^(so|therefore|thus|key|takeaway|in summary|conclusion|bottom line)\b/i.test(b.text)) return 'conclusion'
  const short = b.text.length < 40
  if (short && images.some((im) => overlaps(b, im, b.size * 1.5))) return 'label'
  const mathy = (b.text.match(new RegExp(MATH, 'g'))?.length ?? 0) >= 2 || /^[^a-z]{0,6}=/.test(b.text)
  if (mathy && b.text.length < 90) return 'equation'
  return 'body'
}

export interface ImportedDeck {
  name: string
  slides: Slide[]
  pageAspect: number
}

export async function importPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<ImportedDeck> {
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data }).promise
  const total = Math.min(doc.numPages, MAX_PAGES)
  const slides: Slide[] = []
  let pageAspect = 16 / 9
  for (let p = 1; p <= total; p++) {
    const page = await doc.getPage(p)
    const vp = page.getViewport({ scale: 1 })
    const W = vp.width
    const H = vp.height
    pageAspect = W / H
    // Fit the page into the 16:9 screen (letterbox narrower pages).
    const sx = Math.min(1, pageAspect / (16 / 9))
    const ox = (1 - sx) / 2
    const tc = await page.getTextContent()
    const items: Item[] = []
    for (const raw of tc.items) {
      if (!('str' in raw) || !raw.str.trim()) continue
      const t = raw.transform as number[]
      const size = Math.hypot(t[2], t[3]) || raw.height
      if (size < 2) continue
      items.push({ str: raw.str, x: t[4], y: H - t[5] - size, w: raw.width, size })
    }
    const blocks = toBlocks(toLines(items))
    const images = await imageRects(page, H)
    // Raster of each image region, cropped from a page render.
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(W * scale)
    canvas.height = Math.ceil(H * scale)
    if (images.length) await page.render({ canvas, viewport: page.getViewport({ scale }) }).promise
    const crop = (r: Rect) => {
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(r.w * scale))
      c.height = Math.max(1, Math.round(r.h * scale))
      c.getContext('2d')!.drawImage(canvas, r.x * scale, r.y * scale, r.w * scale, r.h * scale, 0, 0, c.width, c.height)
      return c.toDataURL('image/jpeg', 0.85)
    }
    const norm = (r: Rect) => ({ x: ox + (r.x / W) * sx, y: r.y / H, w: (r.w / W) * sx, h: r.h / H })
    const elements: SlideElement[] = []
    images.slice(0, 6).forEach((r, k) =>
      elements.push({ id: `img${k + 1}`, kind: 'image', content: `Image ${k + 1}`, box: norm(r), fontFrac: Math.min(0.08, (r.h / H) * 0.12), importance: DEFAULT_IMPORTANCE.image, imageSrc: crop(r) }),
    )
    blocks.forEach((b, i) => {
      const kind = roleOf(b, i, blocks, images, H)
      const pad = b.size * 0.15
      elements.push({
        id: `${kind}${i + 1}`,
        kind,
        content: b.text,
        box: norm({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }),
        fontFrac: (b.size * CAP_RATIO) / H,
        importance: DEFAULT_IMPORTANCE[kind],
      })
    })
    // If nothing was tagged a conclusion, the last substantial body block is the takeaway.
    if (!elements.some((e) => e.kind === 'conclusion')) {
      const last = [...elements].reverse().find((e) => e.kind === 'body' && e.content.length > 20)
      if (last && blocks.length > 2) Object.assign(last, { kind: 'conclusion', importance: DEFAULT_IMPORTANCE.conclusion })
    }
    const title = elements.find((e) => e.kind === 'title')?.content ?? `Slide ${p}`
    slides.push({ id: `p${p}`, title, elements, theme: 'light' })
    onProgress?.(p, total)
  }
  return { name: file.name.replace(/\.pdf$/i, ''), slides, pageAspect }
}
