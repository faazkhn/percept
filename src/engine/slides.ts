// Four hand-authored lecture slides (SPEC §5). Boxes are normalised to a 16:9 slide;
// fontFrac is cap height / slide height (0.025 ≈ 18 pt body text on a standard deck).

import type { Slide } from './slide'

export const physicsSlide: Slide = {
  id: 'physics',
  title: 'Simple harmonic motion',
  subject: 'Physics',
  theme: 'light',
  elements: [
    { id: 'title', kind: 'title', content: 'Simple harmonic motion', box: { x: 0.06, y: 0.06, w: 0.6, h: 0.1 }, fontFrac: 0.05, importance: 3 },
    { id: 'body1', kind: 'body', content: 'A mass on a spring feels a restoring force proportional to displacement.', box: { x: 0.06, y: 0.22, w: 0.52, h: 0.12 }, fontFrac: 0.024, importance: 2 },
    { id: 'body2', kind: 'body', content: 'The motion is a sinusoid whose period does not depend on amplitude.', box: { x: 0.06, y: 0.37, w: 0.52, h: 0.12 }, fontFrac: 0.024, importance: 2 },
    { id: 'diagram', kind: 'image', content: 'Mass–spring diagram with x(t) plot', box: { x: 0.62, y: 0.22, w: 0.32, h: 0.36 }, fontFrac: 0.06, importance: 2 },
    { id: 'label-k', kind: 'label', content: 'spring constant k', box: { x: 0.62, y: 0.6, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'label-m', kind: 'label', content: 'mass m', box: { x: 0.8, y: 0.6, w: 0.14, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'equation', kind: 'equation', content: 'T = 2\\pi\\sqrt{\\dfrac{m}{k}}', box: { x: 0.2, y: 0.7, w: 0.3, h: 0.16 }, fontFrac: 0.03, importance: 5 },
    { id: 'conclusion', kind: 'conclusion', content: 'Stiffer spring → shorter period; heavier mass → longer period.', box: { x: 0.52, y: 0.74, w: 0.42, h: 0.1 }, fontFrac: 0.022, importance: 5 },
    { id: 'speech', kind: 'speech', content: 'The period only depends on the mass and the stiffness. Double the mass and the period grows by root two, not by two.', box: { x: 0, y: 0, w: 0, h: 0 }, fontFrac: 0, importance: 4 },
  ],
}

export const csSlide: Slide = {
  id: 'cs',
  title: 'Binary search',
  subject: 'Computer science',
  theme: 'dark',
  elements: [
    { id: 'title', kind: 'title', content: 'Binary search', box: { x: 0.06, y: 0.06, w: 0.5, h: 0.1 }, fontFrac: 0.05, importance: 3 },
    { id: 'body1', kind: 'body', content: 'Input: a sorted array A and a target value t.', box: { x: 0.06, y: 0.22, w: 0.46, h: 0.08 }, fontFrac: 0.024, importance: 2 },
    { id: 'code', kind: 'body', content: 'while lo ≤ hi: mid = (lo+hi)//2; if A[mid] < t: lo = mid+1 else: hi = mid−1', box: { x: 0.06, y: 0.34, w: 0.5, h: 0.24 }, fontFrac: 0.022, importance: 3 },
    { id: 'diagram', kind: 'image', content: 'Array with lo / mid / hi pointers', box: { x: 0.6, y: 0.22, w: 0.34, h: 0.3 }, fontFrac: 0.05, importance: 2 },
    { id: 'label-mid', kind: 'label', content: 'mid halves the range', box: { x: 0.6, y: 0.55, w: 0.2, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'equation', kind: 'equation', content: 'T(n) = T(n/2) + O(1) = O(\\log n)', box: { x: 0.06, y: 0.66, w: 0.44, h: 0.12 }, fontFrac: 0.028, importance: 5 },
    { id: 'conclusion', kind: 'conclusion', content: 'A million items need at most 20 comparisons.', box: { x: 0.54, y: 0.7, w: 0.4, h: 0.1 }, fontFrac: 0.022, importance: 5 },
    { id: 'speech', kind: 'speech', content: 'The invariant is that the target, if present, is always between lo and hi. Every step throws away half of what is left.', box: { x: 0, y: 0, w: 0, h: 0 }, fontFrac: 0, importance: 5 },
  ],
}

export const biologySlide: Slide = {
  id: 'biology',
  title: 'The neuron',
  subject: 'Biology',
  theme: 'light',
  elements: [
    { id: 'title', kind: 'title', content: 'Anatomy of a neuron', box: { x: 0.06, y: 0.06, w: 0.55, h: 0.1 }, fontFrac: 0.05, importance: 3 },
    { id: 'diagram', kind: 'image', content: 'Neuron diagram', box: { x: 0.24, y: 0.22, w: 0.52, h: 0.42 }, fontFrac: 0.06, importance: 3 },
    { id: 'label-dendrite', kind: 'label', content: 'dendrites', box: { x: 0.06, y: 0.26, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 4 },
    { id: 'label-soma', kind: 'label', content: 'cell body (soma)', box: { x: 0.06, y: 0.4, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'label-axon', kind: 'label', content: 'axon', box: { x: 0.78, y: 0.32, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 4 },
    { id: 'label-myelin', kind: 'label', content: 'myelin sheath', box: { x: 0.78, y: 0.46, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'label-synapse', kind: 'label', content: 'axon terminal → synapse', box: { x: 0.78, y: 0.58, w: 0.16, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'body1', kind: 'body', content: 'Signals travel one way: dendrites → soma → axon → terminal.', box: { x: 0.06, y: 0.7, w: 0.5, h: 0.08 }, fontFrac: 0.022, importance: 2 },
    { id: 'conclusion', kind: 'conclusion', content: 'Myelin makes conduction up to 100× faster.', box: { x: 0.06, y: 0.82, w: 0.5, h: 0.08 }, fontFrac: 0.022, importance: 5 },
    { id: 'speech', kind: 'speech', content: 'Myelin insulates the axon so the signal jumps between gaps instead of crawling along it.', box: { x: 0, y: 0, w: 0, h: 0 }, fontFrac: 0, importance: 4 },
  ],
}

export const economicsSlide: Slide = {
  id: 'economics',
  title: 'Price elasticity of demand',
  subject: 'Economics',
  theme: 'light',
  elements: [
    { id: 'title', kind: 'title', content: 'Price elasticity of demand', box: { x: 0.06, y: 0.06, w: 0.6, h: 0.1 }, fontFrac: 0.05, importance: 3 },
    { id: 'chart', kind: 'image', content: 'Demand curves: elastic vs inelastic', box: { x: 0.06, y: 0.2, w: 0.5, h: 0.44 }, fontFrac: 0.06, importance: 3 },
    { id: 'label-elastic', kind: 'label', content: 'elastic (flat)', box: { x: 0.6, y: 0.24, w: 0.18, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'label-inelastic', kind: 'label', content: 'inelastic (steep)', box: { x: 0.6, y: 0.34, w: 0.18, h: 0.05 }, fontFrac: 0.018, importance: 3 },
    { id: 'equation', kind: 'equation', content: '\\varepsilon = \\dfrac{\\%\\Delta Q}{\\%\\Delta P}', box: { x: 0.6, y: 0.46, w: 0.3, h: 0.16 }, fontFrac: 0.03, importance: 5 },
    { id: 'body1', kind: 'body', content: 'Petrol and insulin are inelastic; restaurant meals are elastic.', box: { x: 0.06, y: 0.7, w: 0.6, h: 0.07 }, fontFrac: 0.022, importance: 2 },
    { id: 'conclusion', kind: 'conclusion', content: 'If |ε| < 1, raising the price raises revenue.', box: { x: 0.06, y: 0.82, w: 0.6, h: 0.08 }, fontFrac: 0.024, importance: 5 },
    { id: 'speech', kind: 'speech', content: 'When demand is inelastic, people keep buying after a price rise, so total revenue goes up.', box: { x: 0, y: 0, w: 0, h: 0 }, fontFrac: 0, importance: 4 },
  ],
}

export const SAMPLE_SLIDES: Slide[] = [physicsSlide, csSlide, biologySlide, economicsSlide]
