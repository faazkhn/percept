// Simple line diagrams for the four sample slides. `currentColor` is replaced by the theme ink.
// Keyed by `${slideId}/${elementId}`.

const physics = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
<line x1="16" y1="20" x2="16" y2="110"/><path d="M8 30l8-8M8 50l8-8M8 70l8-8M8 90l8-8M8 110l8-8" stroke-width="2"/>
<path d="M16 65h14l8-16 12 32 12-32 12 32 12-32 12 32 12-32 8 16h12"/>
<rect x="130" y="40" width="54" height="50" rx="4" fill="currentColor" fill-opacity="0.15"/>
<line x1="10" y1="114" x2="200" y2="114" stroke-width="2"/>
<line x1="210" y1="160" x2="312" y2="160" stroke-width="2"/><line x1="214" y1="110" x2="214" y2="196" stroke-width="2"/>
<path d="M214 160c10-36 20-36 30 0s20 36 30 0 20-36 30 0" stroke-width="3"/>
</svg>`

const cs = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 200" fill="none" stroke="currentColor" stroke-width="3" font-family="Inter, sans-serif" font-size="20" text-anchor="middle">
${[2, 5, 8, 12, 16, 23, 38, 56, 72].map((n, i) => `<rect x="${10 + i * 36}" y="70" width="34" height="40" rx="3"${i === 4 ? ' fill="currentColor" fill-opacity="0.2"' : ''}/><text x="${27 + i * 36}" y="97" fill="currentColor" stroke="none">${n}</text>`).join('')}
<path d="M27 150v-32M171 150v-32M315 150v-32" stroke-width="3"/><path d="M19 126l8-8 8 8M163 126l8-8 8 8M307 126l8-8 8 8"/>
<text x="27" y="176" fill="currentColor" stroke="none">lo</text><text x="171" y="176" fill="currentColor" stroke="none">mid</text><text x="315" y="176" fill="currentColor" stroke="none">hi</text>
</svg>`

const biology = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">
<path d="M70 100l-40-40M70 100l-46 6M70 100l-36 44M52 82l-10-30M48 104l-26-18M50 122l-10 30"/>
<circle cx="80" cy="100" r="26" fill="currentColor" fill-opacity="0.15"/><circle cx="80" cy="100" r="8" fill="currentColor"/>
<line x1="106" y1="100" x2="340" y2="100"/>
${[0, 1, 2, 3, 4].map((i) => `<rect x="${124 + i * 44}" y="88" width="34" height="24" rx="12" fill="currentColor" fill-opacity="0.25"/>`).join('')}
<path d="M340 100l30-30M340 100l38 0M340 100l30 30"/><circle cx="372" cy="68" r="5" fill="currentColor"/><circle cx="380" cy="100" r="5" fill="currentColor"/><circle cx="372" cy="132" r="5" fill="currentColor"/>
</svg>`

const economics = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" fill="none" stroke="currentColor" stroke-width="3" font-family="Inter, sans-serif" font-size="18">
<path d="M40 10v180h270" stroke-width="3"/><text x="14" y="24" fill="currentColor" stroke="none">P</text><text x="292" y="212" fill="currentColor" stroke="none">Q</text>
<path d="M60 70l230 40" stroke-width="5"/><path d="M120 20l40 160" stroke-width="5" stroke-dasharray="10 8"/>
</svg>`

export const DIAGRAMS: Record<string, string> = {
  'physics/diagram': physics,
  'cs/diagram': cs,
  'biology/diagram': biology,
  'economics/chart': economics,
}

export const diagramFor = (slideId: string, elementId: string): string | undefined => DIAGRAMS[`${slideId}/${elementId}`]
