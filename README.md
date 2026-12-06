# Percept

**Every seat deserves the full story.**

![Percept: the same slide from the front row and from behind a pillar, then compiled for the room](docs/media/hero.gif)

**Live demo:** https://faazkhn.github.io/percept/ · runs entirely in your browser: no install, no account, nothing uploaded.

A website adapts to your screen. A lecture hall doesn't adapt to your seat. Two people a few metres apart get different lectures: from the back the equation is too small, a pillar hides the labels, the afternoon sun washes out the screen, and the AC drowns the lecturer. The usual fix puts the burden on the person: move forward, wear a device, disclose a disability.

Percept is a **spatial accessibility compiler**. Give it an ordinary deck and a room. It measures how much of every slide, and of what's said, reaches every seat. Then it compiles a version of the deck for that room that raises the worst-served seat as far as it can, and it never makes any seat worse.

## Try it

- **Break the room** (`#/room`): five preset rooms. Drag a pillar, add a standing person, move the sun from 08:00 to 18:00, turn up the AC, change the reverberation, switch lights, mic and blinds. Every change is re-measured in the worker and the room recolours in about 15–35 ms. Click any seat to see the slide through its eyes, before and after.
- **Test your presentation** (`#/test`): drop in a PDF (or use one of the three sample decks), mark anything critical, add what you'll say, pick a room or describe yours, and compile. Then present the compiled deck, or download it plus a one-page room report.

Keyboard: `C` compile, `P` present, `R` reset the room, `←` / `→` move between frames while presenting.

## How it works

### 1. Information Delivery Coverage (IDC)

For each seat *s* and each element *i* of a slide (title, body lines, equation, labels, image, conclusion, and the spoken narration), the engine estimates an availability *a₍s,i₎* between 0 and 1:

```
a(s, e) = legibility × visibleFraction × contrastFactor × viewAngleFactor × glare

IDC_s = 100 × Σ wᵢ · a₍s,i₎ / Σ wᵢ          (wᵢ = importance 1–5)
```

- **Legibility:** the visual angle of the text's cap height at the eye, foreshortened by the horizontal viewing angle. 0 below 10 arcmin, 1 from 20 arcmin, linear between (human-factors guidance puts the preferred minimum at about 16–24′). Equations need 1.25× more, because sub- and superscripts are smaller than the cap height.
- **Visible fraction:** a 3 × 3 grid of rays from the eye to the element on the screen, tested against pillars, standing people and the heads of the people in front (spheres, staggered seating).
- **Contrast:** ambient light on the screen (ceiling rows plus daylight through the windows) raises the black level. `CR = (L_text,hi + L_a) / (L_text,lo + L_a)` with `L_a = E·ρ/π`. 1 at CR ≥ 7, 0 at CR ≤ 1.5, log-linear between. Each theme has its own text and background luminance.
- **Glare:** the sun's position from the time of day; where sunlight through a window lands on the screen, seats within 12° of the specular reflection get × 0.3 on those points.
- **Viewing angle:** a falloff from 45° to 60° horizontally, and from 35° to 50° looking up. The second one is why pushing content to the top of a tall screen hurts the front row.
- **Speech:** a simplified Speech Transmission Index (Houtgast–Steeneken). Talker level with optional mic gain, direct field plus a Sabine reverberant field, noise sources plus a 35 dB floor. Then, for the 14 modulation frequencies F = 0.63–12.5 Hz:
  `m(F) = 1/√(1 + (2πF·RT60/13.8)²) × 1/(1 + 10^(−SNR/10))`, apparent SNR clipped to ±15 dB, averaged into STI. Speech is available from STI 0.3 (0) to 0.6 (1), and captions recover it when the caption itself is readable from that seat. Shown as an estimate ± 0.05.

IDC measures estimated *physical delivery*, never comprehension. The UI says so everywhere.

### 2. Repairs (the compiler)

Move an element, enlarge it (×1.25 / 1.5 / 2, text reflows), enlarge every element of a kind, split the slide into two frames and enlarge to fill them, switch to a high-contrast theme, or add captions at the top or bottom. A deterministic grid packer keeps every element inside a 5% safe margin with no overlaps, **or the repair fails**. Content is never deleted. Labels never move away from the diagram they annotate. Lights, blinds, the mic and the AC are physical changes, so they come out as recommendations.

### 3. The optimiser: no seat left worse

Three plans come out of one beam search (width 12, depth 6) over the same repairs, so the comparison is fair:

| Plan | Objective | Constraints |
|---|---|---|
| Maximise average | mean seat IDC | none |
| **Percept** | **leximin**: maximise the worst seat, then the next worst, … | (1) no seat's IDC drops by more than 1 point · (2) no seat loses a critical element (importance ≥ 4) it could access (a ≥ 0.7) · (3) all content preserved · (4) at most 2 frames per slide · (5) physical changes only for hardware the room has |
| Common practice | share the slides + captions | captions below the slide, which shrinks the slide to make room (like PowerPoint's "below slide" subtitles); personal devices don't count as delivery in the room |

Constraint (2) closes a loophole: without it, a seat could lose the one equation that matters and still count as "improved" because two minor labels got bigger. There's a test for exactly that.

When Percept's worst seat stays below the target (85%), a **coverage report** lists every seat still below it, what each one loses and why, and the physical changes that would help. Each change is re-simulated before it's suggested, and you can try it in the room. It never fakes success.

## Benchmark

`npm run bench` runs the five scenarios (numbers are IDC %, from the engine; this table is copied from that output):

| Scenario | Worst-seat IDC (original / share+captions / max-average / **Percept**) | Mean IDC (same order) | Seats made worse (share+captions / max-average / Percept) | Critical losses (share+captions / max-average / Percept) | Seats below 85 after Percept |
|---|---|---|---|---|---|
| The pillar hall | 38 / 30 / 33 / **48** | 77 / 70 / 94 / **90** | 80 / 9 / **0** | 26 / 8 / **0** | 36 |
| 2 pm glare | 33 / 27 / 47 / **59** | 49 / 44 / 70 / **69** | 78 / 0 / **0** | 0 / 0 / **0** | 100 |
| Noisy AC | 49 / 43 / 83 / **85** | 78 / 75 / 98 / **97** | 52 / 0 / **0** | 42 / 0 / **0** | 0 |
| Flat room, full house | 49 / 41 / 85 / **81** | 78 / 71 / 99 / **95** | 89 / 4 / **0** | 32 / 4 / **0** | 6 |
| Impossible corner | 3 / 2 / 4 / **4** | 68 / 66 / 89 / **88** | 57 / 3 / **0** | 27 / 2 / **0** | 21 |

What it shows:

- Percept made **0 seats worse and lost 0 critical elements in every scenario**. Maximise-average made 16 seats worse across them.
- Percept's worst seat beats the original and common practice in every scenario. Against maximise-average, it wins in three scenarios and ties in the impossible corner. In the full house, maximise-average reaches a higher worst seat (85 vs 81), but only by taking the conclusion away from 4 front-row seats. The test suite asserts exactly this trade-off, rather than hiding it.
- In 2 pm glare, the slides alone can't beat the daylight; the report's top suggestion is to close the blinds.
- In the impossible corner, a pillar blocks the whole screen from some seats. Percept says so and suggests leaving those seats empty; it doesn't pretend.
- Common practice hurts more seats than it helps here, because shrinking the slide to fit captions costs legibility at the back. Captions placed where heads don't block them do much better, and that's what Percept learns to do.

Speed (Apple-silicon laptop, Chrome): one full evaluation of 120 seats × 10 elements takes ~4 ms cold; compiling a scenario scores 4,000–10,000 candidate layouts in about 0.3–0.9 s in a Web Worker.

## Validation

Not yet done. The perception model uses published thresholds (character visual angle, Houtgast–Steeneken STI), but we haven't checked it against real rooms. The next step is back-row photos with OCR, compared with the predicted availability, plus a reading test with low-vision and hard-of-hearing participants. Until then, every number is an estimate from a model.

## Honest limitations

- Availability estimates whether information physically reaches a seat, not whether anyone understands it.
- The acoustics are a simplified SNR → STI model (single broadband band, no octave-band weighting), not a full room-acoustics simulation. Speaker tuning is a recommendation, not automatic control.
- Glare and contrast use simplified photometry (Lambertian screen, a winter sun model with no latitude or date).
- Heads are spheres in a staggered grid; real audiences slouch, lean and wear hats.
- PDF import reads text runs and raster images. Vector-drawn charts aren't detected as images, and the role heuristics (title, equation, conclusion, label) can be wrong: that's why every element is clickable to mark it critical.
- It doesn't replace assistive technology or accommodations. It aims to reduce how often people need to ask for them.

## What's new (and what isn't)

Digital twins, adaptive slides and captions all exist. Prior work covers parts of this: AV-Twin (audiovisual digital twins of rooms), ASPIRE and Presentation A11y (live feedback on presentation accessibility), and patents on resizing slide content for viewing distance. Percept's contribution is the combination: **seat-level Information Delivery Coverage across visual and spoken channels → cross-channel recovery → leximin optimisation with seat-level and critical-element no-regression guarantees → an honest infeasibility report**, benchmarked against common practice rather than only against doing nothing.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests (vitest): perception, repairs, optimiser targets, determinism
npm run bench      # prints the benchmark table above
npm run build      # static build in dist/
```

Requires Node 20+. Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main` (tests must pass).

## Project layout

```
src/engine/     pure, deterministic TypeScript; no React, no randomness
  geometry.ts   rays vs boxes and spheres, visual angle, reflection
  room.ts       rooms, seats (staggered, flat or raked), pillars, windows, lights, noise
  slide.ts      elements, layouts, frames
  perception.ts availability, contrast, glare, sightline cache, IDC
  acoustics.ts  speech level, noise, STI
  repairs.ts    the packer and every repair
  optimise.ts   beam search, leximin + constraints, max-average, common practice, reasons
  report.ts     coverage report and re-simulated physical fixes
  scenarios.ts  the five benchmark rooms
src/worker/     the engine behind comlink in Web Workers (one for live measuring, one for compiling)
src/ui/         landing, 3D twin (react-three-fiber), seat map, seat POV, comparison, presenter,
                PDF import (pdf.js), export (jsPDF)
tests/          engine tests
tools/          Playwright scripts: screenshots, latency, end-to-end deck flow, sample decks
```

## Built with

TypeScript, React, three.js via react-three-fiber and drei, zustand, comlink, KaTeX, pdf.js, jsPDF, framer-motion, the Web Speech API, Vite and Vitest. All open source under their own licences.

**AI-tool disclosure:** built with Claude Code as a coding assistant. The concept, the IDC metric, the optimiser design and its constraints, and the scenarios were specified by the author (see `docs/SPEC.md`). The implementation was AI-assisted, and its outputs were checked by tests and in the browser. The app itself uses no AI model at runtime.
