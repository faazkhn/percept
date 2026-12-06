# Progress log

## Phase 0 — Scaffold (6 Dec, 23:20 IST)
- Vite + React 18 + TypeScript (strict), path alias `@/`, vitest, oxlint (ESLint-compatible, shipped with the Vite template) + Prettier.
- Dependencies from CLAUDE.md installed, plus framer-motion and self-hosted Inter (@fontsource-variable/inter).
- Comlink worker (`src/worker/engine.worker.ts`) answers `ping`; the placeholder page shows the reply.
- Deploy: GitHub Pages via `.github/workflows/deploy.yml` (tests + build on every push to main; `base` is `/percept/` in CI).

## Phase 1 — Perception engine (6 Dec, 23:55 IST)
- `geometry.ts`, `room.ts` (flatRoom / rakedHall with staggered seating, pillars, standing people), `slide.ts`, `acoustics.ts` (Sabine reverberant field + 14-frequency STI), `perception.ts` (visual angle, 3×3 sightlines vs occluders + head spheres, ambient contrast by theme, sun-through-window glare hotspot, viewing angles, IDC), `slides.ts` (4 lecture slides).
- Sightlines are memoised per seat on a 1 cm screen grid (`SightCache`) so the optimiser can reuse them; the worker keeps the cache across edits that don't move geometry.
- Worker exposes `evaluate(room, layout)` and `inspect(room, layout, seat)`.
- Tests: 17 passing, including all six Phase 1 tests. Cold evaluation of 120 seats × 10 elements: **~4 ms** (target < 50 ms).
- Calibration calls: winter sun (35° peak elevation, December); default ceiling lights add 90 lux on the screen (dimmed front rows, typical for projection); theme luminances light (0.12 / 1.0), dark (0.85 / 0.10), high-contrast (1.0 / 0.02) of screen white.
- Baseline, 12×10 flat room: back-row IDC 25–35, front row ~87. Back-row losses are mostly small labels (legibility) and the bottom third (heads).
