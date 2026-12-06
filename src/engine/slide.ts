// Slide model. Boxes are normalised to the slide (x right, y down, 0..1).

export type ElementKind =
  | 'title'
  | 'body'
  | 'equation'
  | 'label'
  | 'conclusion'
  | 'image'
  | 'speech'
  | 'caption'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface SlideElement {
  id: string
  kind: ElementKind
  content: string // text, LaTeX for equations, narration for speech
  box: Box // ignored for 'speech'
  fontFrac: number // cap height as a fraction of slide height
  importance: number // 1..5
  critical?: boolean // overrides importance ≥ 4
  imageSrc?: string // imported raster for 'image' elements (UI only; ignored by the engine)
}

export type Theme = 'light' | 'dark' | 'highContrast'

export interface Slide {
  id: string
  title: string
  subject?: string
  elements: SlideElement[]
  theme: Theme
}

/** One slide as delivered: one or more frames (a split slide has 2). */
export interface Layout {
  slideId: string
  theme: Theme
  frames: SlideElement[][]
}

export const CRITICAL_IMPORTANCE = 4
export const ACCESSIBLE_THRESHOLD = 0.7

export const isCritical = (e: SlideElement): boolean =>
  e.critical ?? e.importance >= CRITICAL_IMPORTANCE

/** Elements that carry information (captions are a channel for speech, not content). */
export const isContent = (e: SlideElement): boolean => e.kind !== 'caption'

export const isVisual = (e: SlideElement): boolean => e.kind !== 'speech'

export const DEFAULT_IMPORTANCE: Record<ElementKind, number> = {
  title: 3,
  body: 2,
  equation: 5,
  label: 3,
  conclusion: 5,
  image: 3,
  speech: 4,
  caption: 0,
}

export const layoutOf = (slide: Slide): Layout => ({
  slideId: slide.id,
  theme: slide.theme,
  frames: [slide.elements],
})

export const SAFE_MARGIN = 0.05

export function boxesOverlap(a: Box, b: Box, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
}

export const insideSafeArea = (b: Box, m = SAFE_MARGIN): boolean =>
  b.x >= m - 1e-9 && b.y >= m - 1e-9 && b.x + b.w <= 1 - m + 1e-9 && b.y + b.h <= 1 - m + 1e-9

/** Content ids delivered by a layout, for the content-preservation check. */
export function deliveredIds(layout: Layout): Set<string> {
  const ids = new Set<string>()
  for (const f of layout.frames) for (const e of f) if (isContent(e)) ids.add(e.id)
  return ids
}
