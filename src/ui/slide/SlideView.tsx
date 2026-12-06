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
}

function Equation({ tex }: { tex: string }) {
  const html = useMemo(() => katex.renderToString(tex, { throwOnError: false, output: 'html' }), [tex])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

export function SlideView({ frame, theme, slideId, effects, highlight, children, className, style, label }: Props) {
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
            <div key={e.id} className={`el el-${e.kind} ${highlight === e.id ? 'is-hl' : ''}`} style={s} data-id={e.id}>
              {e.kind === 'equation' ? (
                <Equation tex={e.content} />
              ) : e.kind === 'image' ? (
                svg ? <span className="diagram" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="img-ph">{e.content}</span>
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
