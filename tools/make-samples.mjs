// Generates the three sample decks in public/samples with headless Chromium's PDF printer,
// so they have real text runs (like a PowerPoint/Keynote/Beamer export) and raster figures.
import { chromium } from 'playwright'

const css = (w, h) => `
@page { size: ${w}in ${h}in; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: #222 }
.s { width: ${w}in; height: ${h}in; position: relative; page-break-after: always; overflow: hidden; background: #fff }
.s > * { position: absolute; margin: 0 }
h1 { font-size: 40px; left: 0.6in; top: 0.45in; font-weight: 700 }
p, li { font-size: 22px; line-height: 1.3 }
.small { font-size: 15px }
.tiny { font-size: 12px }
.eq { font-size: 30px; font-family: 'Times New Roman', serif; font-style: italic }
.key { font-weight: 700; color: #1a4fa0 }
img { border: 1px solid #ccc }
`

// Draws a simple figure into a canvas and returns a PNG data URL (runs in the page).
const figureScript = `
function fig(kind, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d'); x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#334'; x.lineWidth = 4
  if (kind === 'wave') { x.beginPath(); for (let i = 0; i < w; i++) x.lineTo(i, h/2 - Math.sin(i / w * 12) * h * 0.3); x.stroke() }
  if (kind === 'bars') { [0.3,0.55,0.8,0.45,0.65].forEach((v,i) => { x.fillStyle = ['#4a7','#58c','#c85','#86c','#cb4'][i]; x.fillRect(30 + i * (w-60)/5, h - 20 - v*(h-40), (w-60)/5 - 16, v*(h-40)) }) }
  if (kind === 'net') { const pts = [[.2,.3],[.5,.2],[.8,.35],[.35,.7],[.7,.75]]; x.lineWidth = 3; pts.forEach(a => pts.forEach(b => { x.beginPath(); x.moveTo(a[0]*w,a[1]*h); x.lineTo(b[0]*w,b[1]*h); x.stroke() })); pts.forEach(p => { x.fillStyle='#58c'; x.beginPath(); x.arc(p[0]*w,p[1]*h,18,0,7); x.fill() }) }
  if (kind === 'cell') { x.fillStyle='#e6d3b3'; x.beginPath(); x.ellipse(w/2,h/2,w*0.42,h*0.38,0,0,7); x.fill(); x.stroke(); x.fillStyle='#a77'; x.beginPath(); x.arc(w*0.45,h*0.48,h*0.12,0,7); x.fill() }
  return c.toDataURL('image/png')
}
document.querySelectorAll('img[data-fig]').forEach(img => { img.src = fig(img.dataset.fig, img.width * 2, img.height * 2) })
`

const decks = [
  {
    file: 'physics-lecture.pdf', w: 13.333, h: 7.5,
    slides: [
      `<h1>Waves and Oscillations — Lecture 7</h1><p style="left:.6in;top:1.6in">PHYS 102 · Week 4</p><p class="small" style="left:.6in;top:6.6in">Slides adapted for this course</p>`,
      `<h1>Simple harmonic motion</h1><p style="left:.6in;top:1.5in;width:7in">A restoring force proportional to displacement gives sinusoidal motion.</p><img data-fig="wave" style="left:8.2in;top:1.5in;width:4.4in;height:2.6in"><p class="tiny" style="left:8.3in;top:4.2in">displacement x(t)</p><p class="eq" style="left:1in;top:4.6in">x(t) = A cos(ωt + φ)</p><p class="key" style="left:.6in;top:6.3in">So the period does not depend on the amplitude.</p>`,
      `<h1>Energy in the oscillator</h1><p class="eq" style="left:1in;top:1.7in">E = ½ k A² = ½ m v² + ½ k x²</p><ul style="left:.6in;top:2.7in;width:11in"><li>Energy sloshes between kinetic and potential</li><li>Total energy is constant without damping</li><li>Maximum speed at the equilibrium point</li></ul><p class="small" style="left:.6in;top:5.8in">See textbook §15.3 for the derivation</p><p class="key" style="left:.6in;top:6.4in">Key point: doubling the amplitude quadruples the energy.</p>`,
      `<h1>Damped oscillations</h1><img data-fig="wave" style="left:.6in;top:1.5in;width:6in;height:3.4in"><p class="tiny" style="left:.7in;top:5.0in">underdamped</p><p class="tiny" style="left:3.2in;top:5.0in">critically damped</p><p class="eq" style="left:7.2in;top:2.2in">x(t) = A e^(−γt) cos(ω′t)</p><p style="left:7.2in;top:3.4in;width:5.5in">Damping removes energy every cycle.</p><p class="key" style="left:.6in;top:6.4in">Therefore car suspensions are tuned near critical damping.</p>`,
      `<h1>Resonance</h1><img data-fig="bars" style="left:7.4in;top:1.4in;width:5.2in;height:3.6in"><p style="left:.6in;top:1.6in;width:6.4in">Driving at the natural frequency ω₀ makes the amplitude grow until damping balances the input.</p><p class="eq" style="left:.9in;top:3.6in">ω₀ = √(k / m)</p><p class="key" style="left:.6in;top:6.3in">Takeaway: small pushes at the right frequency build large motion.</p>`,
      `<h1>Summary</h1><ul style="left:.6in;top:1.6in;width:11.5in"><li>SHM: restoring force ∝ displacement</li><li>Energy ∝ A²</li><li>Damping and resonance shape real systems</li></ul><p class="small" style="left:.6in;top:6.5in">Problem set 4 due Friday</p>`,
    ],
  },
  {
    file: 'cs-conference-talk.pdf', w: 13.333, h: 7.5,
    slides: [
      `<h1 style="font-size:46px;top:2.2in">Sparse Attention at Scale</h1><p style="left:.6in;top:3.4in">A short talk · Systems Track</p>`,
      `<h1>The problem</h1><p style="left:.6in;top:1.5in;width:12in">Attention cost grows with the square of sequence length.</p><p class="eq" style="left:1in;top:2.6in">cost = O(n² · d)</p><img data-fig="net" style="left:7.5in;top:3.2in;width:5in;height:3in"><p class="key" style="left:.6in;top:6.4in">So long documents are expensive.</p>`,
      `<h1>Our approach</h1><ul style="left:.6in;top:1.6in;width:6.6in"><li>Route each token to k buckets</li><li>Attend within buckets only</li><li>Learn routing end to end</li></ul><img data-fig="net" style="left:7.6in;top:1.5in;width:5in;height:3.4in"><p class="tiny" style="left:7.7in;top:5.0in">token</p><p class="tiny" style="left:10.2in;top:5.0in">bucket</p><p class="eq" style="left:1in;top:5.4in">cost = O(n · k · d)</p>`,
      `<h1>Results</h1><img data-fig="bars" style="left:.6in;top:1.4in;width:7in;height:4.2in"><p class="small" style="left:8in;top:1.6in;width:4.6in">Throughput (tokens/s) on 5 benchmarks; higher is better.</p><p class="tiny" style="left:.7in;top:5.7in">Baseline</p><p class="tiny" style="left:3in;top:5.7in">Ours</p><p class="key" style="left:.6in;top:6.4in">Key result: 3.1× faster at equal accuracy.</p>`,
      `<h1>Thank you</h1><p style="left:.6in;top:1.8in">Questions?</p><p class="small" style="left:.6in;top:6.4in">Code and data available on request</p>`,
    ],
  },
  {
    file: 'dense-student-deck.pdf', w: 10, h: 7.5,
    slides: [
      `<h1 style="font-size:34px">Cell Biology Group Project</h1><p class="small" style="left:.6in;top:1.5in">Team 4 · BIO 110</p>`,
      `<h1 style="font-size:30px">Membrane transport</h1><ul class="small" style="left:.5in;top:1.2in;width:5.4in"><li>Passive diffusion moves molecules down their gradient without energy</li><li>Facilitated diffusion uses channel or carrier proteins</li><li>Active transport uses ATP to move against the gradient</li><li>The sodium–potassium pump moves 3 Na⁺ out and 2 K⁺ in per ATP</li><li>Osmosis is diffusion of water across a semipermeable membrane</li></ul><img data-fig="cell" style="left:6.1in;top:1.3in;width:3.5in;height:2.8in"><p class="tiny" style="left:6.2in;top:4.2in">phospholipid bilayer</p><p class="tiny" style="left:8.0in;top:4.2in">channel protein</p><p class="small key" style="left:.5in;top:6.6in">So: active transport is the only way to build a gradient.</p>`,
      `<h1 style="font-size:30px">Fick's law</h1><p class="eq" style="left:.8in;top:1.4in;font-size:24px">J = −D · ΔC / Δx</p><ul class="tiny" style="left:.5in;top:2.4in;width:9in"><li>J: diffusion flux (mol m⁻² s⁻¹), D: diffusion coefficient, ΔC: concentration difference, Δx: membrane thickness</li><li>Thinner membranes and larger gradients both increase flux</li><li>Temperature raises D, so flux increases with temperature</li></ul><img data-fig="bars" style="left:.6in;top:4.1in;width:4.2in;height:2.2in"><p class="tiny" style="left:5.1in;top:4.3in;width:4.4in">Measured flux vs. gradient (our lab data, n = 5)</p><p class="small key" style="left:.5in;top:6.7in">Therefore flux scales linearly with the gradient.</p>`,
      `<h1 style="font-size:30px">Our experiment</h1><ul class="small" style="left:.5in;top:1.2in;width:9in"><li>Dialysis tubing filled with 20% sucrose, placed in water</li><li>Mass measured every 10 minutes for one hour</li><li>Three replicates per concentration (0, 10, 20, 40%)</li></ul><img data-fig="wave" style="left:.6in;top:3.4in;width:5in;height:2.6in"><p class="tiny" style="left:5.9in;top:3.6in;width:3.6in">Mass change (g) over time (min)</p><p class="small key" style="left:.5in;top:6.6in">Key finding: mass gain rose with sucrose concentration.</p>`,
      `<h1 style="font-size:30px">References</h1><ul class="tiny" style="left:.5in;top:1.2in;width:9in"><li>Alberts B. et al. Molecular Biology of the Cell, 6th ed.</li><li>Lab manual, BIO 110, section 3.2</li><li>Course lecture notes, weeks 3–4</li></ul>`,
    ],
  },
]

const browser = await chromium.launch()
for (const d of decks) {
  const page = await browser.newPage()
  await page.setContent(`<!doctype html><html><head><style>${css(d.w, d.h)}</style></head><body>${d.slides.map((s) => `<section class="s">${s}</section>`).join('')}<script>${figureScript}</script></body></html>`)
  await page.waitForTimeout(300)
  await page.pdf({ path: `public/samples/${d.file}`, width: `${d.w}in`, height: `${d.h}in`, printBackground: true })
  console.log('wrote', d.file)
}
await browser.close()
