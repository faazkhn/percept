// Draw a slide frame into a 2D canvas (used as the 3D screen texture).

import type { SlideElement, Theme } from '@/engine'
import { diagramFor } from './diagrams'
import { CAP_TO_EM, SLIDE_THEME, latexToPlain } from './theme'

const images = new Map<string, HTMLImageElement>()

function svgImage(svg: string, ink: string, onLoad: () => void): HTMLImageElement | null {
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replaceAll('currentColor', ink)), onLoad)
}

export function loadImage(src: string, onLoad: () => void): HTMLImageElement | null {
  let img = images.get(src)
  if (!img) {
    img = new Image()
    img.onload = onLoad
    img.src = src
    images.set(src, img)
  }
  return img.complete && img.naturalWidth ? img : null
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const t = line ? `${line} ${word}` : word
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line)
      line = word
    } else line = t
  }
  if (line) lines.push(line)
  return lines
}

export function drawSlide(
  canvas: HTMLCanvasElement,
  frame: SlideElement[],
  theme: Theme,
  slideId: string,
  onAsset: () => void,
) {
  const ctx = canvas.getContext('2d')!
  const W = canvas.width
  const H = canvas.height
  const t = SLIDE_THEME[theme]
  ctx.fillStyle = t.bg
  ctx.fillRect(0, 0, W, H)
  for (const e of frame) {
    if (e.kind === 'speech') continue
    const x = e.box.x * W
    const y = e.box.y * H
    const w = e.box.w * W
    const h = e.box.h * H
    if (e.kind === 'image') {
      const svg = diagramFor(slideId, e.id)
      ctx.fillStyle = t.muted
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 8)
      ctx.fill()
      const img = e.imageSrc ? loadImage(e.imageSrc, onAsset) : svg ? svgImage(svg, t.ink, onAsset) : null
      if (img && e.imageSrc) {
        ctx.drawImage(img, x, y, w, h)
      } else if (img) {
        const s = Math.min(w / img.naturalWidth, h / img.naturalHeight) * 0.9
        ctx.drawImage(img, x + (w - img.naturalWidth * s) / 2, y + (h - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s)
      }
      continue
    }
    const px = e.fontFrac * CAP_TO_EM * H
    const weight = e.kind === 'title' || e.kind === 'conclusion' ? 700 : e.kind === 'label' ? 600 : 400
    ctx.font = `${weight} ${px}px "Inter Variable", Inter, system-ui, sans-serif`
    ctx.textBaseline = 'top'
    if (e.kind === 'caption') {
      ctx.fillStyle = 'rgba(0,0,0,0.82)'
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = '#ffffff'
    } else ctx.fillStyle = e.kind === 'conclusion' || e.kind === 'equation' ? t.accent : t.ink
    const text = e.kind === 'equation' ? latexToPlain(e.content) : e.content
    const lines = wrap(ctx, text, w - (e.kind === 'caption' ? px : 0))
    const lh = px * 1.25
    lines.forEach((ln, i) => ctx.fillText(ln, x + (e.kind === 'caption' ? px / 2 : 0), y + (e.kind === 'caption' ? px * 0.35 : 0) + i * lh, w))
  }
}

/** Load every image a frame needs so a synchronous draw is complete (used by PDF export). */
export async function preloadAssets(frame: SlideElement[], theme: Theme, slideId: string): Promise<void> {
  const ink = SLIDE_THEME[theme].ink
  const srcs: string[] = []
  for (const e of frame) {
    if (e.kind !== 'image') continue
    if (e.imageSrc) srcs.push(e.imageSrc)
    else {
      const svg = diagramFor(slideId, e.id)
      if (svg) srcs.push('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replaceAll('currentColor', ink)))
    }
  }
  await Promise.all(
    srcs.map((src) => {
      loadImage(src, () => undefined)
      return images.get(src)!.decode().catch(() => undefined)
    }),
  )
}
