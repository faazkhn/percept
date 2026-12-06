# Devpost submission draft

Covers every item in the hackathon's Project Description requirements and Final Submission Checklist. Claude Code replaces the {{numbers}} in Phase 7 (→ docs/DEVPOST_FINAL.md).

**Project name:** Percept
**Tagline (≤ 60 chars):** Every seat deserves the full story.
**Primary domain:** Education & Learning Innovation
**Also relevant:** Social Impact & Public Innovation · Data Science & Research · Creative Arts, Design & Digital Media
**Built with:** typescript, react, three.js, react-three-fiber, web-workers, pdf.js, jspdf, katex, tesseract.js, web-speech-api, vitest, vite, vercel

---

## Inspiration
Sit at the back of a lecture hall and you get a different lecture. The equation is too small to read, a pillar hides the labels, the afternoon sun washes out the screen, the AC eats the lecturer's voice. The usual answer puts the burden on the person: move forward, wear a device, disclose a disability. Slides are designed for a rectangle on a laptop, not for the room they're shown in. Websites learned to adapt to every screen years ago. Rooms never learned to adapt to every seat.

## What it does
Percept is a **spatial accessibility compiler**. You give it a presentation and a room; it compiles a version of the presentation where the worst-served seats get the full story, without making any other seat worse.

1. **Measures Information Delivery Coverage (IDC).** For every seat and every element of every slide (title, equation, labels, conclusion, spoken explanation), Percept estimates how much of it physically reaches that seat:
   - the visual angle text subtends at the eye
   - sightlines past pillars, people and the heads in front
   - glare and contrast from windows and lights
   - speech intelligibility from distance, noise and reverberation (a simplified Speech Transmission Index)

   `IDC = Σ wᵢ·aᵢ / Σ wᵢ`, the importance-weighted availability. It's an estimate of delivery, not comprehension, and we say so everywhere.
2. **Lets you break the room.** A live 3D twin where anyone can add a pillar or a standing person, move the sun through the day, turn up the AC or change the reverberation, and watch every seat's coverage update instantly. Click any seat to see the slide through that seat's eyes.
3. **Repairs across channels, without deleting anything.** It moves, enlarges, splits and re-themes slide content, and recovers lost speech through captions it places where they can actually be seen. Lights, blinds and microphone changes come as recommendations.
4. **Guarantees no seat is left worse.** The optimiser raises the worst seat first (leximin) under hard constraints:
   - no seat's coverage drops
   - no critical element anyone could access becomes inaccessible
   - all content is preserved
   - the slide and time budget is respected

   We show it beside a naive "maximise the average" optimiser, which makes {{AVG_HARMED_TOTAL}} seats worse across our scenarios, and beside common practice (share the slides + captions).
5. **Admits when it can't fix the room.** It reports which seats can't be reached and what physical change would fix them.
6. **Works on your own slides.** Upload a PDF, pick a room, see who you're losing, then present the compiled deck or download it with a one-page room report. Everything runs in your browser; nothing is uploaded.

## Who it's for
Lecturers and conference speakers; university accessibility and facilities teams auditing rooms; anyone in a seat that the slides weren't designed for, including people with low vision, hearing loss, or just an unlucky seat.

## How we built it
- **The engine is a pure, deterministic TypeScript module** running in a Web Worker, unit-tested independently of the UI. It covers geometry (ray casting against occluders and head spheres), visual-angle legibility, photometric contrast with a specular glare hotspot, and an STI approximation combining reverberation (RT60) and signal-to-noise across the 14 modulation frequencies.
- **Compiler:** a non-overlapping layout packer plus a beam search shared by three optimisers, so the comparison is fair: average-max, Percept (leximin + constraints) and the common-practice baseline.
- **Frontend:**
  - React + three.js (react-three-fiber) for the twin
  - an accessible heatmap: colour-blind-safe ramp, hatching, numbers, table view
  - pdf.js for deck import
  - jsPDF for export
  - the Web Speech API for live captions, with a transcript fallback
- **Validation:** back-seat photos processed with OCR (tesseract.js), compared against predicted availability, plus a small reading test with volunteers.

## Results
| Scenario | Worst seat: original | Share + captions | Maximise average | **Percept** | Seats made worse (avg-max / Percept) |
|---|---|---|---|---|---|
{{BENCHMARK_TABLE_ROWS}}

Validation: {{VALIDATION_SUMMARY}}

## What makes it different
Digital twins, adaptive slides and captions all exist on their own. Prior work includes:
- AV-Twin (audiovisual digital twins)
- ASPIRE and Presentation A11y (live presentation accessibility)
- patents on resizing content for viewing distance

Percept's contribution is the combination:
- seat-level information coverage across visual *and* spoken channels
- cross-channel recovery
- a fairness-constrained optimiser that provably never trades one seat's access for another's within its model
- an honest infeasibility report

It's measured against what people already do, not just against doing nothing.

## Challenges
- Making the fairness guarantee real: a seat can "improve" overall while losing the one equation that matters, so we added critical-element no-regression on top of seat-level no-regression.
- Keeping 100+ seats × every element × 9 sightline rays under 50 ms so the room can be broken live.
- Turning arbitrary PDFs into meaningful elements (titles, equations, conclusions) without uploading them anywhere.

## Accomplishments
- A judge can break our room and watch it heal from a link, with no install.
- Zero seats made worse and zero critical elements lost across every benchmark scenario, while the naive optimiser harmed {{AVG_HARMED_TOTAL}} seats.
- Predictions checked against real back-row photos.

## What we learned
Optimising for the average hides people. Constraints are product features: "never make anyone worse" changed every design decision. And honesty sells: the infeasibility report is one of the most convincing screens.

## What's next
- Live camera calibration of a real room from one phone sweep.
- Direct control of DSP-capable speakers.
- PowerPoint and Keynote export.
- A lecture-hall audit mode for whole campuses.
- A proper user study with low-vision and hard-of-hearing participants.

## Current status
Working prototype, deployed. The engine is unit-tested; 5 benchmark scenarios; PDF import and export; presenter mode with captions.

## Use of AI tools and external resources
Built with Claude Code as a coding assistant. The concept, the IDC metric, the optimiser design and constraints, the scenarios, and the validation were designed and verified by us; implementation was AI-assisted and reviewed. Open-source libraries: React, three.js, react-three-fiber, drei, pdf.js, jsPDF, KaTeX, tesseract.js, comlink, framer-motion (all under their respective licenses). The perception formulas follow published human-factors guidance on character visual angle and the Houtgast–Steeneken STI method (simplified).

## Links
- Live demo: {{DEPLOY_URL}}
- Repo: {{REPO_URL}}
- Video: {{VIDEO_URL}}

## Final checklist (from the rules)
- [ ] Title and description complete
- [ ] Category selected (Education)
- [ ] Problem and solution explained
- [ ] Links and documentation accessible (open them in incognito)
- [ ] Screenshots + video included
- [ ] External resources and AI contributions acknowledged
- [ ] The submission matches what the deployed app actually does
