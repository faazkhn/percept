import katex from 'katex'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import type { SlideElement, Theme } from '@/engine'
import { diagramFor } from './diagrams'
import { CAP_TO_EM, SLIDE_THEME } from './theme'
import './slide.css'

export interface ElementEffect {
  blurCqh?: number // blur radius in % of slide height
  wash?: number // 0..1 white wash-out over the element
  dim?: number // 0..1 extra dimming
}

interface Props {
  frame: SlideElement[]
  theme: Theme
  slideId: string
  effects?: Record<string, ElementEffect>
  highlight?: string | null
  children?: ReactNode // overlays in slide coordinates
  className?: string
  style?: CSSProperties
  label?: string
  onElementClick?: (e: SlideElement) => void
}

function Equation({ tex }: { tex: string }) {
  const html = useMemo(() => katex.renderToString(tex, { throwOnError: false, output: 'html' }), [tex])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

export function SlideView({ frame, theme, slideId, effects, highlight, children, className, style, label, onElementClick }: Props) {
  const t = SLIDE_THEME[theme]
  return (
    <div
      className={`slide ${className ?? ''}`}
      style={{ background: t.bg, color: t.ink, ['--accent' as string]: t.accent, ['--muted' as string]: t.muted, ...style }}
      role="img"
      aria-label={label ?? 'Slide'}
    >
      {frame
        .filter((e) => e.kind !== 'speech')
        .map((e) => {
          const fx = effects?.[e.id]
          const blur = fx?.blurCqh ? `blur(${fx.blurCqh}cqh)` : undefined
          const s: CSSProperties = {
            left: `${e.box.x * 100}%`,
            top: `${e.box.y * 100}%`,
            width: `${e.box.w * 100}%`,
            height: `${e.box.h * 100}%`,
            fontSize: `${e.fontFrac * CAP_TO_EM * 100}cqh`,
            filter: blur,
            opacity: fx?.dim ? 1 - fx.dim : undefined,
          }
          const svg = e.kind === 'image' ? diagramFor(slideId, e.id) : undefined
          return (
            <div
              key={e.id}
              className={`el el-${e.kind} ${highlight === e.id ? 'is-hl' : ''} ${e.critical ? 'is-critical' : ''} ${onElementClick ? 'is-clickable' : ''}`}
              style={s}
              data-id={e.id}
              onClick={onElementClick ? () => onElementClick(e) : undefined}
              role={onElementClick ? 'button' : undefined}
              tabIndex={onElementClick ? 0 : undefined}
              aria-pressed={onElementClick ? !!e.critical : undefined}
              aria-label={onElementClick ? `${e.kind}: ${e.content.slice(0, 60)}${e.critical ? ' (critical)' : ''}` : undefined}
              onKeyDown={onElementClick ? (ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), onElementClick(e)) : undefined}
            >
              {e.kind === 'equation' && e.content.includes('\\') ? (
                <Equation tex={e.content} />
              ) : e.kind === 'image' ? (
                e.imageSrc ? <img src={e.imageSrc} alt={e.content} className="raster" /> : svg ? <span className="diagram" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="img-ph">{e.content}</span>
              ) : (
                e.content
              )}
              {fx?.wash ? <span className="wash" style={{ opacity: fx.wash }} /> : null}
            </div>
          )
        })}
      {children}
    </div>
  )
}
