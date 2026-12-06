# Percept — project instructions for Claude Code

## What we are building
Percept makes every seat in a room the best seat. A website adapts to your screen; a room doesn't adapt to where you sit. Percept measures how much of a lecture each seat is losing (slides and speech), then re-delivers the lost information until the worst-served seat gets the full lecture — and it refuses any fix that makes another seat worse.

Hackathon: Dev Winter of Creativity (Devpost, online, judged on a video + live link). Judging criteria: Presentation, Problem Solving, Creativity (also: innovation, practical relevance, implementation). Deadline: 8 Dec 2026, 03:30 IST. Submit by 01:30 IST at the latest.

Full spec: `docs/SPEC.md`. Build order: `docs/BUILD_PLAN.md`. Always read both before starting a phase.

Positioning: **a spatial accessibility compiler.** Input: an ordinary deck + a room. Output: a room-optimised deck (present it or download it). The 3D simulator is the compiler's test environment. Tagline: **Every seat deserves the full story.**

## The three flagship ideas (everything else supports these)
1. **Information Delivery Coverage (IDC)** — per seat, per slide element, how much information gets through (visual angle, sightline, glare/contrast, speech STI with reverberation + noise). `IDC_s = 100 × Σ wᵢ·a_{s,i} / Σ wᵢ`. Shown as an accessible heatmap, a seat table and a "see through this seat's eyes" view. It measures delivery, never comprehension.
2. **Cross-channel repair (the compiler)** — recover lost information by re-laying-out the slide (move, enlarge, split, raise, re-theme) or via another channel (captions, placed by the same optimiser). Content is never deleted.
3. **No-seat-left-worse optimiser** — `max min_s IDC_s` (leximin) with hard constraints: no seat's IDC drops, no critical element that was accessible becomes inaccessible, all content preserved, frame/time budget respected. Shown side by side against "maximise the average" (which harms seats) and against common practice ("share the slides + captions"). Honest "coverage impossible" report when it can't be done.

## Hard rules
- Static web app, no backend. Judges must be able to open the deployed link and break the room themselves.
- The engine is deterministic, pure TypeScript, unit-tested, runs in a Web Worker. No LLM in the core loop.
- Never delete slide content in a repair. Splitting a slide into frames is allowed; dropping text is not.
- Never claim to measure comprehension. UI copy says "estimated information availability".
- No audience cameras, no face detection, no personal data. The only camera use is the optional back-seat photo check (OCR on the screen, processed locally).
- Every number shown in the UI must come from the engine, never hard-coded.
- Keep visuals clean and premium: dark UI, one accent colour, heatmap red→amber→green, smooth transitions. Judges score presentation.

## Stack
- Vite + React 18 + TypeScript (strict)
- three.js via @react-three/fiber + @react-three/drei
- zustand for state
- KaTeX for equations
- Web Worker (comlink) for the engine
- vitest for tests
- tesseract.js for the back-seat photo check
- pdfjs-dist for deck import (PDF); JSZip for PPTX (stretch)
- jsPDF for exporting the compiled deck + room report
- Web Speech API for live captions (Chrome)
- Deploy: Vercel or GitHub Pages (static)

## Repo layout
```
src/
  engine/          pure TS: geometry, perception, repairs, optimiser, scenarios (no React)
    geometry.ts    vectors, ray-box, ray-sphere, visual angle
    room.ts        room/seat/occluder/light/noise types + builders
    slide.ts       slide element types, layout, frames
    perception.ts  per-seat per-element availability
    acoustics.ts   speech level, noise level, SNR → STI
    repairs.ts     candidate repair actions
    optimise.ts    leximin + Pareto search, average-max baseline, infeasibility report
    scenarios.ts   preset rooms + slides
    benchmark.ts   runs all scenarios, emits results table
  worker/          comlink worker wrapping engine
  ui/
    twin/          3D room (R3F), draggable occluders, sun, lights
    map/           top-down seat heatmap + seat inspector
    pov/           "through this seat's eyes" slide view
    slide/         slide renderer (HTML/SVG + KaTeX), presenter mode
    optimiser/     side-by-side comparison panel, impossible report
    camera/        back-seat photo check (OCR)
    import/        PDF (pdf.js) → slide elements; PPTX stretch
    export/        compiled deck PDF + room report (jsPDF)
    landing/       two entry points: Break the room / Test your presentation
    captions/      live captions
  state/           zustand store
tests/             vitest: engine only
```

## Conventions
- Units: metres, degrees, dB, lux. Name variables with units (`distanceM`, `angleArcmin`).
- Scores are 0..1. Seat score = importance-weighted mean of element availability.
- Engine functions are pure: (room, slide, settings) → result. No globals.
- Each phase ends with: tests passing, `npm run build` clean, deployed preview updated, short note appended to `docs/PROGRESS.md`.
- Commit after every working step with a clear message.

## Definition of done (whole project)
- Deployed link works on desktop Chrome with no console errors.
- 5 scenario presets load instantly; each shows Original vs Share slides + captions vs Maximise average vs Percept with worst-seat IDC, mean IDC, seats made worse and critical elements lost.
- "Test your presentation": upload a PDF, pick a room, get the heatmap, compile, present or download (deck PDF + room report).
- Clicking any seat shows that seat's view of the slide, before and after repair.
- Judges can drag an occluder / move the sun / add noise and the map updates in under 300 ms.
- Presenter mode renders the repaired slide full-screen.
- README with GIF, how it works, the maths, honest limitations, AI-tool disclosure.
