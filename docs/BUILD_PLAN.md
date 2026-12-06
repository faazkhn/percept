# Percept — Build Plan

Deadline: **8 Dec 2026, 03:30 IST.** Target submission: **01:30 IST** (2 h buffer for Devpost upload issues).
Rule: the engine is built and tested before the pretty UI. A working ugly engine beats a beautiful broken one. Every phase ends deployed.

Times assume a start of ~23:30 IST on 6 Dec. Sleep is scheduled; don't skip it, the video needs a clear head.

| # | Phase | When (IST) | Hours |
|---|---|---|---|
| 0 | Scaffold + deploy pipeline | Sun 23:30 – 00:15 | 0.75 |
| 1 | Engine: geometry, room, slide, perception, acoustics + tests | 00:15 – 03:30 | 3.25 |
| — | Sleep | 03:30 – 08:30 | 5 |
| 2 | Engine: repairs, optimisers, constraints, scenarios, benchmark + tests | 08:30 – 11:30 | 3 |
| 3 | UI: 3D twin, break-the-room toolbar, seat map + table, seat POV | 11:30 – 15:30 | 4 |
| 4 | UI: optimiser comparison, impossible report, presenter mode, captions | 15:30 – 18:00 | 2.5 |
| 5 | Test your presentation: PDF import, compile, export deck + room report, landing page | 18:00 – 20:30 | 2.5 |
| 6 | Validation: back-seat camera check + reading test with friends; polish | 20:30 – 22:00 | 1.5 |
| 7 | Video + README + Devpost | 22:00 – 01:00 | 3 |
| 8 | Submit, verify link in incognito | 01:00 – 01:30 | 0.5 |

If behind schedule, cut in this order (last = first to cut): PPTX import → camera OCR check → reading test → time-of-day animation → PDF export (keep presenter mode). **Never cut:** IDC heatmap, seat POV, the 4-way optimiser comparison, the impossible report, the PDF import.

---

## Phase 0 — Scaffold (0.75 h)
- `npm create vite@latest percept -- --template react-ts`; add deps from CLAUDE.md.
- ESLint + Prettier, vitest, strict TS, path alias `@/`.
- Comlink worker skeleton that returns `ping`.
- Deploy to Vercel (or GitHub Pages) and confirm the URL loads.
- **Done when:** deployed "Percept" placeholder with dark theme; `npm test` runs.

## Phase 1 — Perception engine (3.25 h)
Files: `geometry.ts`, `room.ts`, `slide.ts`, `perception.ts`, `acoustics.ts`.
- Ray–box, ray–sphere, visual angle, reflection about a normal, angle between vectors.
- `flatRoom`, `rakedHall` builders; seats with heads as occluders.
- 4 sample slides as JSON (physics, CS, biology, economics), with speech narration.
- `availability(room, slide, seat, element)` per SPEC §6.1–6.4; `speechAvailability` per §6.5 (STI with RT60 + SNR); `idc(room, slide)` → per-seat IDC + per-element matrix.
- Worker wrapper `evaluate(room, slide)`.
- **Tests (must pass):**
  - a 2 cm cap height at 3 m is legible; at 15 m it isn't
  - a pillar between eye and element → visibleFraction 0
  - a raked room blocks less of the bottom third than a flat room
  - the glare hotspot affects only seats near the reflected ray
  - STI drops when RT60 rises and when SNR falls; monotonic
  - 120 seats × 10 elements evaluated in < 50 ms (benchmark test, log the time)

## Phase 2 — Compiler & optimiser (3 h)
Files: `repairs.ts`, `optimise.ts`, `scenarios.ts`, `benchmark.ts`.
- Repairs per SPEC §7 with a grid packer that never overlaps and never drops content; captions are a normal element.
- Beam search (width 8, depth 4) shared by the three optimisers: **average-max**, **Percept (leximin + 5 constraints)**, and the **common-practice baseline**.
- Impossible report with reasons + suggested physical fixes.
- 5 scenarios per SPEC §9. Tune them so that:
  - average-max harms ≥ 1 seat in at least 3 scenarios (top-band moves hurt the front row via the vertical-angle penalty)
  - Percept harms 0 seats and loses 0 critical elements in all scenarios
  - Percept's worst seat beats both baselines in scenarios 1–4
  - scenario 5 triggers the impossible report
- `benchmark.ts` prints a markdown table (used in the README and video).
- **Tests:** constraint violations are rejected; content is preserved; the critical-element loophole (trade an equation for two labels) is rejected; determinism (same input → same plan).

## Phase 3 — Core UI (4 h)
- Layout: 3D twin left 60%, panels right 40%. Dark, one accent colour, Inter font.
- **3D twin (R3F)**: room shell, tiered seats coloured by IDC, screen with the live slide rendered to a canvas texture, draggable occluders (TransformControls constrained to the floor), sun arrow from timeOfDay, light rows, noise spheres pulsing at their level.
- **Toolbar**: Add pillar · Add standing person · Time of day · AC level · Lights · Mic · RT60 · Scenario · Reset. Every change → worker → re-colour in < 300 ms (debounce 60 ms).
- **Seat map** (viridis ramp + hatching + numbers) and **table view**.
- **Seat inspector**: per-element before/after availability table + IDC.
- **Seat POV**: slide rendered with blur ∝ legibility deficit, occluder silhouettes projected and masked, glare gradient, STI bar. Before/after toggle.

## Phase 4 — Optimiser UI + presenting (2.5 h)
- Four columns: Original · Share slides + captions · Maximise average · **Percept**. Mini heatmaps, worst/mean IDC, seats made worse (red if > 0), critical elements lost.
- "Compile for this room" button animates the slide re-layout (framer-motion layout animations) and the heatmap transition.
- Repair list with a one-line reason each ("Moved equation to the upper-left: pillar blocks lower-centre for 14 seats").
- Impossible report modal.
- Presenter mode: full screen, frames, captions (Web Speech API, with a notes-transcript fallback), companion short link.

## Phase 5 — Test your presentation (2.5 h)
- Landing page with two cards: **Break the room** / **Test your presentation**.
- PDF import per SPEC §5.1 (pdf.js), role heuristics, click-to-mark critical, notes textarea for speech.
- Room picker (the 5 presets + "custom": rows, cols, flat/raked, screen size).
- Compile → results view (same panels) → **Download compiled deck (PDF)** + **room report (PDF)**.
- Test with 3 real decks (a lecture PDF from a course site, a conference talk, a dense student deck). Fix parsing edge cases.

## Phase 6 — Validation + polish (1.5 h)
- Camera check page: upload back-seat photos → tesseract.js OCR on the screen region → token recall per element → measured vs predicted scatter + correlation.
- Run the reading test (3 seats × original/compiled × 3–5 friends); put the results table in the README.
- Polish: loading states, empty states, keyboard shortcuts (R reset, C compile, P present), favicon, OG image, page title.
- Run the full benchmark; paste the table into the README.

## Phase 7 — Story (3 h)
- Record the video per `docs/DEMO_VIDEO_SCRIPT.md` (target 2:30, max 3:00).
- README: hero GIF, one-liner, how it works (IDC formula, STI, optimiser constraints), benchmark table, validation, limitations, prior work, AI-tool disclosure, how to run.
- Devpost fields per `docs/DEVPOST_SUBMISSION.md`; 5–6 screenshots.

## Phase 8 — Submit (0.5 h)
- Open the deployed link in incognito on a second machine; run scenario 1 + upload a PDF.
- Repo public, README renders, video public/unlisted on YouTube.
- Submit on Devpost; category **Education** primary (plus Social Impact / Data Science / Creative Design where the form allows).
