import type { Theme } from '@/engine'

export const SLIDE_THEME: Record<Theme, { bg: string; ink: string; accent: string; muted: string }> = {
  light: { bg: '#ffffff', ink: '#3b3f45', accent: '#1d6fd8', muted: '#e8ebef' },
  dark: { bg: '#1d2127', ink: '#e4e6ea', accent: '#6cb6ff', muted: '#2a2f37' },
  highContrast: { bg: '#000000', ink: '#ffffff', accent: '#ffd60a', muted: '#1a1a1a' },
}

/** Inter's cap height is ~0.727 em; fontFrac is cap height / slide height. */
export const CAP_TO_EM = 1 / 0.727

/** Rough LaTeX → plain text for places KaTeX can't go (canvas textures, PDF). */
export function latexToPlain(s: string): string {
  return s
    .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\pi/g, 'π')
    .replace(/\\varepsilon|\\epsilon/g, 'ε')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\log/g, 'log')
    .replace(/\\%/g, '%')
    .replace(/\\[a-zA-Z]+/g, '')
    .replace(/[{}]/g, '')
}
