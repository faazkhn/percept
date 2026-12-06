// Layout repairs (SPEC §7). Every repair returns a new layout or null when it can't be
// laid out. No repair ever removes content: the packer either places every element or fails.

import {
  SAFE_MARGIN,
  boxesOverlap,
  insideSafeArea,
  isContent,
  type Box,
  type ElementKind,
  type Layout,
  type SlideElement,
  type Theme,
} from './slide'

export type Region = 'top' | 'upper-left' | 'upper-right' | 'left' | 'right' | 'centre'
export const REGIONS: Region[] = ['top', 'upper-left', 'upper-right', 'left', 'right', 'centre']
const REGION_ANCHOR: Record<Region, [number, number]> = {
  top: [0.5, 0.1],
  'upper-left': [0.25, 0.22],
  'upper-right': [0.75, 0.22],
  left: [0.25, 0.5],
  right: [0.75, 0.5],
  centre: [0.5, 0.45],
}
export const REGION_LABEL: Record<Region, string> = {
  top: 'the top band',
  'upper-left': 'the upper left',
  'upper-right': 'the upper right',
  left: 'the left',
  right: 'the right',
  centre: 'the centre',
}

export type CaptionPosition = 'top' | 'bottom'

export type Repair =
  | { kind: 'enlarge'; elementId: string; factor: number }
  | { kind: 'enlargeKind'; elementKind: ElementKind; factor: number }
  | { kind: 'move'; elementId: string; region: Region }
  | { kind: 'split'; fill: number; spread: boolean }
  | { kind: 'theme'; theme: Theme }
  | { kind: 'captions'; position: CaptionPosition }

export const ENLARGE_FACTORS = [1.25, 1.5, 2]
/** Biggest cap height we'll enlarge text to (as a fraction of slide height). */
export const MAX_FONT_FRAC = 0.09
const GAP = 0.012
const STEP = 0.02
const USABLE = 1 - 2 * SAFE_MARGIN

export const CAPTION_ID = 'captions'
export const CAPTION_FONT_FRAC = 0.032
const CAPTION_H = 0.11

// ---------- packer ----------

const centreOf = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2]

/**
 * Place a box of size w×h as close as possible to (au, av) without overlapping `placed`.
 * Grid search over the safe area; deterministic.
 */
function placeNear(w: number, h: number, au: number, av: number, placed: Box[]): Box | null {
  if (w > USABLE + 1e-9 || h > USABLE + 1e-9) return null
  let best: Box | null = null
  let bestD = Infinity
  const xMax = 1 - SAFE_MARGIN - w
  const yMax = 1 - SAFE_MARGIN - h
  const xs: number[] = []
  const ys: number[] = []
  for (let x = SAFE_MARGIN; x <= xMax + 1e-9; x += STEP) xs.push(x)
  for (let y = SAFE_MARGIN; y <= yMax + 1e-9; y += STEP) ys.push(y)
  // Also try the exact anchor position (clamped), so untouched layouts stay put.
  xs.push(Math.min(xMax, Math.max(SAFE_MARGIN, au - w / 2)))
  ys.push(Math.min(yMax, Math.max(SAFE_MARGIN, av - h / 2)))
  for (const x of xs) {
    for (const y of ys) {
      const cx = x + w / 2 - au
      const cy = y + h / 2 - av
      const d = cx * cx + cy * cy
      if (d >= bestD) continue
      const b = { x, y, w, h }
      if (placed.some((p) => boxesOverlap(b, p, GAP))) continue
      best = b
      bestD = d
    }
  }
  return best
}

interface PackItem {
  el: SlideElement
  w: number
  h: number
  anchor: [number, number]
}

/** Pack items in order (callers sort by priority); fixed boxes are obstacles. Null if any won't fit. */
function pack(items: PackItem[], fixed: SlideElement[] = []): SlideElement[] | null {
  const placed: Box[] = fixed.map((f) => f.box)
  const out: SlideElement[] = [...fixed]
  for (const it of items) {
    const b = placeNear(it.w, it.h, it.anchor[0], it.anchor[1], placed)
    if (!b) return null
    placed.push(b)
    out.push({ ...it.el, box: b })
  }
  return out
}

const byPriority = (a: SlideElement, b: SlideElement) =>
  b.importance - a.importance || a.box.y - b.box.y || a.box.x - b.box.x

/** Visual elements on the slide (speech has no box). */
const visual = (f: SlideElement[]) => f.filter((e) => e.kind !== 'speech')
const nonVisual = (f: SlideElement[]) => f.filter((e) => e.kind === 'speech')

/**
 * Re-lay out a frame after `changed` elements got new sizes/anchors. First try to keep every
 * other element where it is; if that fails, repack everything near its current position.
 */
function relayout(frame: SlideElement[], changed: Map<string, PackItem>): SlideElement[] | null {
  const vis = visual(frame)
  const fixedCaption = vis.filter((e) => e.kind === 'caption' && !changed.has(e.id))
  const others = vis.filter((e) => !changed.has(e.id) && e.kind !== 'caption')
  const items = [...changed.values()].sort((a, b) => byPriority(a.el, b.el))
  const quick = pack(items, [...fixedCaption, ...others])
  if (quick) return [...quick, ...nonVisual(frame)]
  const all: PackItem[] = [
    ...items,
    ...others.map((e) => ({ el: e, w: e.box.w, h: e.box.h, anchor: centreOf(e.box) })),
  ].sort((a, b) => byPriority(a.el, b.el))
  const full = pack(all, fixedCaption)
  return full ? [...full, ...nonVisual(frame)] : null
}

/** New size for an element enlarged by f. Text reflows to stay inside the safe width. */
function enlargedSize(e: SlideElement, f: number): { w: number; h: number } | null {
  const w = e.box.w * f
  const h = e.box.h * f
  if (w <= USABLE) return { w, h }
  if (e.kind === 'image' || e.kind === 'equation') return null
  // Text: same area at the larger font, wrapped onto more lines.
  return { w: USABLE, h: (h * w) / USABLE }
}

function enlargeItem(e: SlideElement, f: number): PackItem | null {
  if (e.kind === 'caption' || e.kind === 'speech') return null
  if (e.kind !== 'image' && e.fontFrac * f > MAX_FONT_FRAC + 1e-9) return null
  const size = enlargedSize(e, f)
  if (!size) return null
  return { el: { ...e, fontFrac: e.fontFrac * f }, ...size, anchor: centreOf(e.box) }
}

// ---------- repairs ----------

const mapFrames = (layout: Layout, fn: (f: SlideElement[]) => SlideElement[] | null): Layout | null => {
  const frames: SlideElement[][] = []
  for (const f of layout.frames) {
    const nf = fn(f)
    if (!nf) return null
    frames.push(nf)
  }
  return { ...layout, frames }
}

function enlargeWhere(layout: Layout, pick: (e: SlideElement) => boolean, f: number): Layout | null {
  let touched = false
  const next = mapFrames(layout, (frame) => {
    const changed = new Map<string, PackItem>()
    for (const e of visual(frame)) {
      if (!pick(e)) continue
      const it = enlargeItem(e, f)
      if (!it) return null
      changed.set(e.id, it)
    }
    if (!changed.size) return frame
    touched = true
    return relayout(frame, changed)
  })
  return touched ? next : null
}

function move(layout: Layout, id: string, region: Region): Layout | null {
  let touched = false
  const next = mapFrames(layout, (frame) => {
    const e = frame.find((x) => x.id === id)
    if (!e || e.kind === 'speech' || e.kind === 'caption') return frame
    touched = true
    const anchor = REGION_ANCHOR[region]
    // Move = re-anchor; if the region is taken, neighbours shift (relayout).
    const others = visual(frame).filter((x) => x.id !== id)
    const b = placeNear(e.box.w, e.box.h, anchor[0], anchor[1], others.map((o) => o.box))
    if (b) return [...others, { ...e, box: b }, ...nonVisual(frame)]
    return relayout(frame, new Map([[id, { el: e, w: e.box.w, h: e.box.h, anchor }]]))
  })
  return touched ? next : null
}

/** Group labels with the image they annotate so a split keeps them together. */
function groups(frame: SlideElement[]): SlideElement[][] {
  const vis = visual(frame).filter((e) => e.kind !== 'caption' && e.kind !== 'title')
  const images = vis.filter((e) => e.kind === 'image')
  const out: SlideElement[][] = images.map((i) => [i])
  for (const e of vis) {
    if (e.kind === 'image') continue
    if (e.kind === 'label' && images.length) {
      const [cx, cy] = centreOf(e.box)
      let bi = 0
      let bd = Infinity
      images.forEach((im, i) => {
        const [ix, iy] = centreOf(im.box)
        const d = Math.hypot(cx - ix, cy - iy)
        if (d < bd) {
          bd = d
          bi = i
        }
      })
      out[bi].push(e)
    } else out.push([e])
  }
  // reading order
  return out.sort((a, b) => a[0].box.y - b[0].box.y || a[0].box.x - b[0].box.x)
}

/** Largest uniform enlargement (from the list) at which a frame still packs. */
function fillFrame(frame: SlideElement[], maxFill: number, spreadOut: boolean): SlideElement[] | null {
  const vis = visual(frame)
  const caption = vis.filter((e) => e.kind === 'caption')
  const rest = vis.filter((e) => e.kind !== 'caption')
  // Spread anchors to use the space the other frame's elements left behind.
  const ys = rest.map((e) => centreOf(e.box)[1])
  const yMin = Math.min(...ys)
  const yMax = Math.max(...ys)
  for (const f of [2, 1.75, 1.5, 1.25, 1].filter((x) => x <= maxFill)) {
    const items: PackItem[] = []
    let ok = true
    for (const e of rest) {
      const it = f === 1 ? { el: e, w: e.box.w, h: e.box.h, anchor: centreOf(e.box) } : enlargeItem(e, f)
      if (!it) {
        ok = false
        break
      }
      const [cx, cy] = centreOf(e.box)
      const spread = yMax > yMin ? 0.15 + ((cy - yMin) / (yMax - yMin)) * 0.65 : 0.45
      items.push({ ...it, anchor: e.kind === 'title' || !spreadOut ? [cx, cy] : [cx, spread] })
    }
    if (!ok) continue
    const packed = pack(items.sort((a, b) => byPriority(a.el, b.el)), caption)
    if (packed) return [...packed, ...nonVisual(frame)]
  }
  return null
}

function split(layout: Layout, maxFrames: number, fill: number, spreadOut: boolean): Layout | null {
  if (layout.frames.length !== 1 || maxFrames < 2) return null
  const frame = layout.frames[0]
  const titles = visual(frame).filter((e) => e.kind === 'title')
  const captions = visual(frame).filter((e) => e.kind === 'caption')
  const gs = groups(frame)
  if (gs.length < 2) return null
  // Balance by area, keeping reading order.
  const area = (g: SlideElement[]) => g.reduce((a, e) => a + e.box.w * e.box.h, 0)
  const total = gs.reduce((a, g) => a + area(g), 0)
  let acc = 0
  let cut = 1
  for (let i = 0; i < gs.length - 1; i++) {
    acc += area(gs[i])
    cut = i + 1
    if (acc >= total / 2) break
  }
  const speech = nonVisual(frame)
  const a = fillFrame([...titles, ...captions, ...gs.slice(0, cut).flat(), ...speech], fill, spreadOut)
  const b = fillFrame([...titles, ...captions, ...gs.slice(cut).flat(), ...speech], fill, spreadOut)
  return a && b ? { ...layout, frames: [a, b] } : null
}

export function captionElement(position: CaptionPosition, narration: string): SlideElement {
  return {
    id: CAPTION_ID,
    kind: 'caption',
    content: narration,
    box: { x: SAFE_MARGIN, y: position === 'top' ? SAFE_MARGIN : 1 - SAFE_MARGIN - CAPTION_H, w: USABLE, h: CAPTION_H },
    fontFrac: CAPTION_FONT_FRAC,
    importance: 0,
  }
}

function captions(layout: Layout, position: CaptionPosition): Layout | null {
  const speech = layout.frames.flat().find((e) => e.kind === 'speech')
  if (!speech || layout.frames.some((f) => f.some((e) => e.kind === 'caption'))) return null
  const cap = captionElement(position, speech.content)
  return mapFrames(layout, (frame) => {
    const vis = visual(frame)
    const clash = vis.filter((e) => boxesOverlap(e.box, cap.box, GAP))
    const keep = vis.filter((e) => !clash.includes(e))
    // Elements under the caption strip move just clear of it, staying near where they were.
    const items = clash
      .sort(byPriority)
      .map((e) => ({ el: e, w: e.box.w, h: e.box.h, anchor: centreOf(e.box) }))
    const packed = pack(items, [cap, ...keep])
    if (packed) return [...packed, ...nonVisual(frame)]
    const all = vis.sort(byPriority).map((e) => ({ el: e, w: e.box.w, h: e.box.h, anchor: centreOf(e.box) }))
    const full = pack(all, [cap])
    return full ? [...full, ...nonVisual(frame)] : null
  })
}

export interface RepairOptions {
  maxFramesPerSlide: number
}

export function applyRepair(layout: Layout, r: Repair, opts: RepairOptions): Layout | null {
  switch (r.kind) {
    case 'enlarge':
      return enlargeWhere(layout, (e) => e.id === r.elementId, r.factor)
    case 'enlargeKind':
      return enlargeWhere(layout, (e) => e.kind === r.elementKind, r.factor)
    case 'move':
      return move(layout, r.elementId, r.region)
    case 'split':
      return split(layout, opts.maxFramesPerSlide, r.fill, r.spread)
    case 'theme':
      return layout.theme === r.theme ? null : { ...layout, theme: r.theme }
    case 'captions':
      return captions(layout, r.position)
  }
}

/** Layout validity: inside the safe area, no overlaps, every content element delivered. */
export function validateLayout(layout: Layout, original: Layout): string | null {
  for (const frame of layout.frames) {
    const vis = visual(frame)
    for (const e of vis) if (!insideSafeArea(e.box)) return `${e.id} outside safe area`
    for (let i = 0; i < vis.length; i++)
      for (let j = i + 1; j < vis.length; j++)
        if (boxesOverlap(vis[i].box, vis[j].box)) return `${vis[i].id} overlaps ${vis[j].id}`
  }
  const have = new Set(layout.frames.flat().filter(isContent).map((e) => e.id + '|' + e.content))
  for (const e of original.frames.flat().filter(isContent))
    if (!have.has(e.id + '|' + e.content)) return `content lost: ${e.id}`
  return null
}

export function describeRepair(r: Repair, nameOf: (id: string) => string): string {
  switch (r.kind) {
    case 'enlarge':
      return `Enlarged ${nameOf(r.elementId)} ×${r.factor}`
    case 'enlargeKind':
      return `Enlarged all ${r.elementKind}s ×${r.factor}`
    case 'move':
      return `Moved ${nameOf(r.elementId)} to ${REGION_LABEL[r.region]}`
    case 'split':
      return `Split the slide into two frames${r.fill > 1 ? ' and enlarged the content to fill them' : ''}`
    case 'theme':
      return 'Switched to the high-contrast theme'
    case 'captions':
      return `Added captions at the ${r.position}`
  }
}
