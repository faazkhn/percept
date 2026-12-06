# Devpost submission (final)

Filled from `npm run bench` on 7 Dec 2026. Every number here comes from the engine. Fields marked **[YOU]** are yours to complete.

**Project name:** Percept
**Tagline (≤ 60 chars):** Every seat deserves the full story.
**Primary domain:** Education & Learning Innovation
**Also relevant:** Social Impact & Public Innovation · Data Science & Research · Creative Arts, Design & Digital Media
**Built with:** typescript, react, three.js, react-three-fiber, web-workers, comlink, pdf.js, jspdf, katex, web-speech-api, vitest, vite, github-pages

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

   We show it beside a naive "maximise the average" optimiser, which makes 16 seats worse across our five scenarios, and beside common practice (share the slides + captions).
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

## Results
| Scenario | Worst seat: original | Share + captions | Maximise average | **Percept** | Seats made worse (avg-max / Percept) |
|---|---|---|---|---|---|
| The pillar hall | 38 | 30 | 33 | **48** | 9 / **0** |
| 2 pm glare | 33 | 27 | 47 | **59** | 0 / **0** |
| Noisy AC | 49 | 43 | 83 | **85** | 0 / **0** |
| Flat room, full house | 49 | 41 | 85 | **81** | 4 / **0** |
| Impossible corner | 3 | 2 | 4 | **4** | 3 / **0** |

Worst-seat IDC in %, from the engine. In the full house, maximise-average reaches a higher worst seat only by taking the conclusion away from 4 front-row seats; Percept refuses that trade. In the impossible corner a pillar blocks the whole screen from some seats, and Percept says so instead of pretending. Common practice (captions below a shrunk slide) made 52–89 seats worse per scenario, because the smaller slide costs legibility at the back.

Validation: not yet done. The model uses published thresholds, but we haven't checked it against real rooms; that's the first thing on the roadmap.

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
- Zero seats made worse and zero critical elements lost across every benchmark scenario, while the naive optimiser harmed 16 seats.
- A judge can drag a pillar and see every seat re-measured in about 15–35 ms; a whole scenario compiles (4,000–10,000 candidate layouts) in under a second, in the browser.

## What we learned
Optimising for the average hides people. Constraints are product features: "never make anyone worse" changed every design decision. And honesty sells: the infeasibility report is one of the most convincing screens.

## What's next
- Live camera calibration of a real room from one phone sweep.
- Direct control of DSP-capable speakers.
- PowerPoint and Keynote export.
- A lecture-hall audit mode for whole campuses.
- A proper user study with low-vision and hard-of-hearing participants.

## Current status
Working prototype, deployed on GitHub Pages. 25 engine tests (perception, repairs, optimiser targets, the critical-element loophole, determinism); 5 benchmark scenarios; PDF import and export (compiled deck + room report); presenter mode with transcript or live captions; companion deck links. Not yet validated against real rooms.

## Use of AI tools and external resources
**[YOU]** Add your AI declaration here.

Open-source libraries: React, three.js, react-three-fiber, drei, zustand, comlink, pdf.js, jsPDF, KaTeX, framer-motion (each under its own licence). The perception formulas follow published human-factors guidance on character visual angle and the Houtgast–Steeneken STI method (simplified). The app uses no AI model at runtime.

## Human judgment
- **Product and metric design:** the IDC definition, what counts as "critical", the accessibility threshold (70%) and the coverage target (85%).
- **Fairness rules:** choosing leximin over the average, and adding critical-element no-regression after seeing that seat-level no-regression alone allows trading an equation for two labels.
- **Calibration calls**, each logged in `docs/PROGRESS.md`: head size, staggered seating, the room geometry, the winter sun, and the search depth.
- **Honesty calls:** reporting the full-house case where maximise-average gets a higher worst seat, and claiming no validation until it's done.

## Responsible AI and data
- **Data:** no personal data. No audience cameras or face detection. Uploaded decks are parsed in the browser and never leave the device. Companion links carry the compiled text in the URL itself; there is no server.
- **Limits:** the numbers estimate physical delivery, not comprehension; the acoustics and photometry are simplified; there's no validation against real rooms yet.
- **Bias and failure modes:** the model assumes typical adult seated eye height and normal vision thresholds, so it can overestimate access for people with low vision or hearing loss. PDF role guesses can be wrong (every element can be re-marked critical). Live captions in Chrome may be processed on Google's servers; the UI says so, and transcript captions work offline.

## Links
- Live demo: https://faazkhn.github.io/percept/
- Repo: https://github.com/faazkhn/percept
- Video: **[YOU]** YouTube link after upload

## Final checklist (from the rules)
- [ ] Title and description complete
- [ ] Category selected (Education)
- [ ] Problem and solution explained
- [ ] Links and documentation accessible (open them in incognito)
- [ ] Screenshots + video included
- [ ] External resources and AI contributions acknowledged **[YOU]**
- [ ] The submission matches what the deployed app actually does
