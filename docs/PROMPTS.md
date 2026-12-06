# Prompts for Claude Code

Paste one prompt per phase. Start a fresh session per phase if context gets long; CLAUDE.md and docs/ carry the state. After each phase, check the "Done when" in BUILD_PLAN.md yourself before moving on.

---

## Phase 0
```
Read CLAUDE.md, docs/SPEC.md and docs/BUILD_PLAN.md fully before doing anything.
Do Phase 0 of BUILD_PLAN.md: scaffold the Vite + React + TS project in this repo with every dependency listed in CLAUDE.md, strict TS, ESLint/Prettier, vitest, the path alias, and a comlink worker that answers ping. Dark placeholder page titled "Percept — Every seat deserves the full story". Then set up deployment (Vercel CLI if available, otherwise GitHub Pages via an Actions workflow) and give me the exact commands I must run to log in. Create docs/PROGRESS.md and log what you did. Commit.
```

## Phase 1
```
Do Phase 1 of BUILD_PLAN.md exactly as specified in docs/SPEC.md §4–6 (room, slide, perception, acoustics with the RT60 + SNR STI formulation, IDC). Write the tests listed in Phase 1 first, then implement until they pass. Keep the engine pure TS with no React imports. Author the 4 sample slides as JSON with realistic lecture content, element boxes, fontFrac, importance and narration. Expose evaluate(room, slide) through the worker. Print the benchmark timing. Update PROGRESS.md and commit.
```

## Phase 2
```
Do Phase 2 of BUILD_PLAN.md per docs/SPEC.md §7–9. Implement the repairs with a non-overlapping grid packer that never drops content, then one beam search shared by three optimisers: average-max, Percept (leximin with all five constraints from §8 B, including critical-element no-regression and the frame budget), and the common-practice baseline (§8 C). Implement the impossible report with reasons and suggested physical fixes. Build the 5 scenarios and tune them until the Phase 2 targets hold; write tests that assert those targets so they can't silently regress. benchmark.ts must print a markdown table: scenario | worst IDC (orig / share+captions / avg-max / Percept) | mean IDC | seats made worse | critical elements lost. Paste the table into PROGRESS.md. Commit.
```

## Phase 3
```
Do Phase 3 of BUILD_PLAN.md. Read docs/SPEC.md §10 first. Build the 3D twin with @react-three/fiber and drei, the break-the-room toolbar, the accessible seat map (viridis ramp, hatching, numbers, table view), the seat inspector with a per-element before/after table, and the Seat POV view (blur proportional to legibility deficit, projected occluder silhouettes, glare gradient, STI bar, before/after toggle). All numbers come from the worker. Interactions must re-render in under 300 ms; measure and log it. Visual quality matters as much as correctness: dark UI, Inter, one accent colour, smooth transitions, no layout jank. Deploy, update PROGRESS.md, commit.
```

## Phase 4
```
Do Phase 4 of BUILD_PLAN.md: the four-column optimiser comparison (Original / Share slides + captions / Maximise average / Percept), the "Compile for this room" animation (framer-motion layout transitions for slide elements plus a heatmap colour transition), the repair list with one-line reasons, the impossible-report modal, and presenter mode with frames, captions (Web Speech API with the notes-transcript fallback) and the companion short link. Deploy, update PROGRESS.md, commit.
```

## Phase 5
```
Do Phase 5 of BUILD_PLAN.md per docs/SPEC.md §5.1–5.2: the landing page with the two entry points, PDF import with pdf.js (text blocks → elements, role heuristics, click-to-mark critical, notes textarea for speech), the room picker including a custom room, compile, and export of the compiled deck PDF plus a one-page room report with jsPDF. Everything stays in the browser. Test with the 3 PDFs in /samples (I'll add them) and fix parsing edge cases. Deploy, update PROGRESS.md, commit.
```

## Phase 6
```
Do Phase 6 of BUILD_PLAN.md: the back-seat camera check page (tesseract.js OCR on the screen region, token recall per element, measured vs predicted scatter with the correlation; write the results plus my reading-test table into docs/VALIDATION.md), then polish (loading/empty states, shortcuts R/C/P, favicon, OG image). Run the full benchmark and update the README table. Then review the whole app as a harsh hackathon judge: list the 10 most visible rough edges, fix them, and log them in PROGRESS.md. Deploy, commit.
```

## Phase 7
```
Write README.md per BUILD_PLAN.md Phase 7: hero GIF placeholder path, one-liner, how it works (IDC formula, STI formulation, optimiser objective and the 5 constraints), the benchmark table from benchmark.ts, the validation results from docs/VALIDATION.md, honest limitations and prior work exactly as in SPEC §11–12, an AI-tool disclosure (built with Claude Code; list which parts were AI-assisted and what I designed and verified), and run instructions. Then produce docs/DEVPOST_FINAL.md by filling docs/DEVPOST_SUBMISSION.md with the real numbers from the benchmark and validation.
```

## Anytime: harsh judge review
```
Act as a harsh Devpost judge (Presentation, Problem Solving, Creativity). Open the deployed app and the README. Score each criterion 1–10 with reasons, list the 5 things most likely to cost us first place, and fix every one that is fixable in under 30 minutes.
```
