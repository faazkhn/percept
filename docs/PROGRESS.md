# Progress log

## Phase 0 — Scaffold (6 Dec, 23:20 IST)
- Vite + React 18 + TypeScript (strict), path alias `@/`, vitest, oxlint (ESLint-compatible, shipped with the Vite template) + Prettier.
- Dependencies from CLAUDE.md installed, plus framer-motion and self-hosted Inter (@fontsource-variable/inter).
- Comlink worker (`src/worker/engine.worker.ts`) answers `ping`; the placeholder page shows the reply.
- Deploy: GitHub Pages via `.github/workflows/deploy.yml` (tests + build on every push to main; `base` is `/percept/` in CI).

## Phase 1 — Perception engine (6 Dec, 23:28 IST)
- `geometry.ts`, `room.ts` (flatRoom / rakedHall with staggered seating, pillars, standing people), `slide.ts`, `acoustics.ts` (Sabine reverberant field + 14-frequency STI), `perception.ts` (visual angle, 3×3 sightlines vs occluders + head spheres, ambient contrast by theme, sun-through-window glare hotspot, viewing angles, IDC), `slides.ts` (4 lecture slides).
- Sightlines are memoised per seat on a 1 cm screen grid (`SightCache`) so the optimiser can reuse them; the worker keeps the cache across edits that don't move geometry.
- Worker exposes `evaluate(room, layout)` and `inspect(room, layout, seat)`.
- Tests: 17 passing, including all six Phase 1 tests. Cold evaluation of 120 seats × 10 elements: **~4 ms** (target < 50 ms).
- Calibration calls: winter sun (35° peak elevation, December); default ceiling lights add 90 lux on the screen (dimmed front rows, typical for projection); theme luminances light (0.12 / 1.0), dark (0.85 / 0.10), high-contrast (1.0 / 0.02) of screen white.
- Baseline, 12×10 flat room: back-row IDC 25–35, front row ~87. Back-row losses are mostly small labels (legibility) and the bottom third (heads).

## Phase 2 — Compiler & optimiser (6 Dec, 23:35 IST)
- `repairs.ts`: enlarge (one element or all of a kind, ×1.25/1.5/2, text reflows), move (6 regions), split (2 frames, labels stay with their image, fill ×1.25–2, spread or keep anchors), high-contrast theme, captions (top/bottom). A deterministic grid packer places every element inside the 5% safe margin with no overlaps, or the repair fails. Content is never dropped.
- `optimise.ts`: one beam search shared by max-average and Percept (leximin; rejects any plan where a seat's IDC drops > 1 point or a seat loses a critical element it could access). Percept picks the leximin-best feasible plan among everything either search scored. Common-practice baseline: captions below a shrunk slide. Element availability columns are memoised, so ~4,000–10,000 candidate layouts are scored per scenario in under 1 s.
- `report.ts`: impossible report — every seat below target, each element it still loses with the reason, and physical changes (move screen, empty seats behind a pillar, mic, AC, blinds, lights, bigger screen) **each re-checked with the engine** before it's suggested.
- Search parameters: beam width 12, depth 6 (SPEC said 8 / 4; depth 4 ran out of steps after the obvious Pareto repairs, so max-average never reached its harmful moves).
- Calibration calls: head sphere r = 8 cm at +5 cm above the eyes (SPEC's r 10 cm @ +8 cm hid too much); staggered seating; hall preset = 5 m screen, bottom edge 1.8 m, front row 2.8 m; daylight through a window 150 lux on the screen.
- Honest result: in "Flat room, full house" max-average's worst seat (88) beats Percept's (81) — but only by taking the conclusion away from 4 front-row seats. The test asserts exactly that: Percept wins on the worst seat unless max-average harmed someone to get there.

| Scenario | Worst-seat IDC (original / share+captions / max-average / **Percept**) | Mean IDC (same order) | Seats made worse (max-average / Percept) | Critical elements lost (max-average / Percept) | Seats below 85 after Percept |
|---|---|---|---|---|---|
| The pillar hall | 38 / 30 / 39 / **48** | 77 / 70 / 94 / **89** | 4 / **0** | 4 / **0** | 38 |
| 2 pm glare | 33 / 27 / 47 / **61** | 49 / 44 / 70 / **69** | 0 / **0** | 0 / **0** | 100 |
| Noisy AC | 49 / 43 / 83 / **86** | 78 / 75 / 98 / **98** | 0 / **0** | 0 / **0** | 0 |
| Flat room, full house | 49 / 41 / 88 / **81** | 78 / 71 / 99 / **95** | 4 / **0** | 4 / **0** | 6 |
| Impossible corner | 3 / 2 / 4 / **4** | 68 / 66 / 89 / **82** | 3 / **0** | 2 / **0** | 33 |

## Phase 3 — Core UI (6 Dec, 23:43 IST)
- 3D twin (R3F): room shell, the live slide on the screen (canvas texture), seated audience coloured by IDC, draggable pillars/people (TransformControls, floor-constrained), windows + sun arrow, pulsing noise sources, lecturer; camera presets (overview / lecturer / selected seat).
- Break-the-room toolbar: scenario, add pillar, add standing person, time of day, AC level, reverb (RT60), lights, mic, blinds, reset (R).
- Seat map: viridis ramp, hatching for < 50 and 50–85 bands, numbers in every cell, keyboard-selectable; sortable table view.
- Seat POV: blur ∝ legibility deficit, wash-out from contrast/angle, projected pillar and head silhouettes, glare hotspot gradient, perspective tilt by seat angle, STI bar with ±0.05 band; before/after toggle.
- Seat inspector: per-element before/after table with the main loss.
- Measured re-measure latency (Playwright, `tools/perf.mjs`): 14–33 ms for time slider, AC slider, add pillar, scenario load, on the deployed site.

## Phase 4 — Optimiser UI + presenting (6 Dec, 23:47 IST)
- Four-column comparison (original / share slides + captions / maximise average / Percept) with mini heatmaps, worst, mean, seats made worse and critical losses (red when > 0). Clicking a column shows that plan in the room.
- "Compile for this room" (C): the slide on the 3D screen glides to the compiled layout; the heatmap recolours.
- Repair list with one-line reasons generated from the engine (which seats gained and what limited them before).
- Coverage report modal: seats below target, what each still loses and why, and physical fixes each re-simulated, with "Try it" to apply one in the simulation.
- Presenter mode (P): full screen, frames with ← →, captions placed where the optimiser put them; transcript captions from the narration by default, live Web Speech API captions in Chrome (with a server-processing note), off. Companion link on frame 1 → `#/deck/<scenario>` (compiled deck for phones).
- Labels can no longer be moved away from their diagram (they grow in place); benchmark re-run, all Phase 2 targets still hold.

## Phase 5 — Test your presentation (6 Dec, 23:58 IST)
- Landing page (`#/`): the two entry points, and a live hero: the same pillar-hall slide seen from the front row and from behind the pillar, flipping between original and compiled every few seconds. Every number comes from the engine.
- PDF import (`src/ui/import/pdfImport.ts`, pdf.js, in the browser): text items → lines → blocks with box and cap height; raster images found by tracking the transform matrix through the operator list and cropped from a page render; role heuristics (title, equation, conclusion, label, body); 4:3 pages letterboxed into the 16:9 screen. Click any element to mark it critical; a notes box per slide becomes the spoken element.
- Room picker: the 5 preset rooms or a custom room (rows, seats per row, screen width, flat/raked).
- Compile the whole deck in the worker (6 slides ≈ 1.3 s), per-slide before/after, deck-level heatmaps, present the whole deck, open any slide in the 3D room.
- Export (jsPDF): compiled deck PDF (one page per frame) and a one-page room report (before/after heatmaps, four-way comparison, repairs with reasons, coverage that can't be reached + re-simulated physical fixes, companion link, method note).
- Companion link for imported decks: compiled layout (text only) deflated into the URL hash, so there's still no server.
- Samples: `tools/make-samples.mjs` prints three decks with headless Chromium (16:9 physics lecture, 16:9 conference talk, 4:3 dense student deck), with real text runs and raster figures, served from `/samples`. The flow was tested end to end with Playwright (`tools/testflow.mjs`): import → compile → both downloads, no console errors.
- Parsing fixes found while testing: plain-text equations from PDFs are no longer fed to KaTeX; the room report's text is made safe for jsPDF's built-in fonts (→ was garbled).

## Phase 6 — Polish (7 Dec, 00:02 IST)
- Impeccable polish pass: removed eyebrow labels, themed selection/scrollbars/caret, mobile check (hint hidden on small screens), report dialog no longer closes itself in React StrictMode, smaller noise spheres, favicon, Open Graph/Twitter meta, lazy-loaded pages (landing loads without three.js, pdf.js or jsPDF).
- Not built: the back-seat camera/OCR check (stretch; cut list). No validation numbers are claimed anywhere.

## Phase 7 — Story (7 Dec, 00:10 IST)
- README (how it works, maths, benchmark table, honest limitations, prior work, run instructions, AI-tool disclosure) and `docs/DEVPOST_FINAL.md` filled with the benchmark numbers; fields marked [YOU] are for the author.
- Demo video (~1:42), fully reproducible:
  1. `video/vo/script.json` → `video/vo/render.py` (Qwen3-TTS 1.7B Base voice clone via mlx-audio, best of 3 takes by Whisper match) → `energize.py` (pitch spread + tempo) → `video/vo/assemble.py` (VO track + word timings).
  2. `node tools/record.mjs <url> video/assets/clips` records the app shots (CDP screencast → ffmpeg); `node tools/stills.mjs` captures the hook POV stills.
  3. `python3 video/gen.py` builds `video/film/index.html` (HyperFrames): hook, idea, measure, break the room, compile, fairness numbers, coverage report, your deck, close; burned-in captions from the aligned words. `npx hyperframes render -q delivery`.
- Every on-screen number comes from the engine (benchmark output or the app itself).

## Final check (7 Dec, 03:14 IST)
- Live site re-tested with Playwright: re-measure 6–21 ms per interaction, the CS-talk sample deck compiles in 0.8 s, both PDF downloads work, no console errors.
- Judge's-eye risks left open, by choice: the pillar hall's worst seat only rises 38 → 48, because seats directly behind the pillar can't be fixed by slides (the coverage report says so); there's no real-room validation yet (stated in README and Devpost); the full-house trade-off where max-average gets a higher worst seat by harming 4 seats is shown openly.
- Remaining for the author: watch and upload the video (`~/Downloads/percept-demo.mp4`), fill the [YOU] fields in `docs/DEVPOST_FINAL.md`, submit by 01:30 IST on 8 Dec.
