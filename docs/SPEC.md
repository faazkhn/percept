# Percept — Product & Engine Specification

> **Every seat deserves the full story.**
> We don't ask you to find a better seat. We make every seat better.

**Positioning:** Percept is a *spatial accessibility compiler*. It takes an ordinary presentation and a room, measures how much information reaches every seat (Information Delivery Coverage, IDC), and compiles a room-optimised presentation that improves access for the worst-served seats without degrading access anywhere else. The 3D room simulator is the compiler's test environment.

Two entry points on the landing page:
- **Break the room** — preset rooms and slides; drag pillars, move the sun, add noise, watch it heal.
- **Test your presentation** — upload your own deck (PDF; PPTX stretch), pick a room, see which seats struggle, download the compiled deck or present it.

## 1. Problem
In any lecture hall, two people a few metres apart receive very different lectures. The back row can't read the equation, a pillar hides the diagram labels, the 2 pm sun washes out the screen, the AC drowns the lecturer's voice. Today the fix is to put the burden on the person: move to the front, wear a device, disclose a disability. Slides are designed for a rectangle on a laptop, not for the room they are shown in.

Percept moves the responsibility to the room: it measures what each seat is losing and fixes the shared delivery, without asking anyone to install anything or identify themselves — and without making any seat worse.

## 2. Users
- **Lecturer / presenter** (primary): opens Percept, picks or describes the room, loads slides, presents in Percept's presenter mode.
- **Facilities / accessibility office**: audits rooms ("which seats in Hall B lose more than 30% of a typical lecture at 2 pm?").
- **Judges** (demo): break the room and watch it heal.

## 3. Core concepts
| Term | Meaning |
|---|---|
| Room | Box with a screen, seats (with tiers), occluders, windows, lights, noise sources, a talker |
| Element | A unit of slide information: title, body line, equation, diagram label, key conclusion, image, plus the spoken narration attached to the slide |
| Availability | 0..1 estimate that an element's information reaches a seat |
| IDC (Information Delivery Coverage) | Importance-weighted mean availability across a slide's elements, as %. `IDC_s = 100 × Σ wᵢ·a_{s,i} / Σ wᵢ`. Measures estimated *delivery*, not comprehension |
| Information loss | 100 − IDC. "Packet loss for humans." |
| Critical element | importance ≥ 4 (equations, conclusions, key labels by default; the user can mark any element critical) |
| Accessible | an element is "accessible" at a seat when a ≥ 0.7 |
| Repair | An action that changes delivery: re-layout, re-theme, channel recovery, environment recommendation |
| Plan | A set of repairs |

## 4. Room model (`engine/room.ts`)
```ts
type Vec3 = { x: number; y: number; z: number }      // metres, y up, screen on z = 0 wall facing +z
interface Room {
  widthM: number; depthM: number; heightM: number;
  screen: { center: Vec3; widthM: number; heightM: number; normal: Vec3; luminanceNits: number; reflectance: number }
  seats: Seat[]
  occluders: Occluder[]          // boxes (pillars, standing person, lectern) — draggable
  windows: Window[]              // for sun glare / ambient
  lights: Light[]                // ceiling rows, on/off
  noise: NoiseSource[]           // AC, projector fan, corridor
  talker: { position: Vec3; levelDbAt1m: number; micGainDb: number }
  timeOfDay: number              // hours, drives sun direction
}
interface Seat { id: string; row: number; col: number; eye: Vec3; headRadiusM: number } // eye height seated ≈ 1.2 m + tier rise
interface Occluder { id: string; kind: 'pillar'|'person'|'lectern'|'box'; min: Vec3; max: Vec3 }
```
- Seat heads (spheres, r = 0.1 m, centred 0.08 m above eye) act as occluders for seats behind. This matters: in a flat room the bottom third of the screen is blocked for rear rows. In a raked room it isn't.
- Builders: `flatRoom(rows, cols)`, `rakedHall(rows, cols, risePerRowM)`.

## 5. Slide model (`engine/slide.ts`)
```ts
interface SlideElement {
  id: string
  kind: 'title'|'body'|'equation'|'label'|'conclusion'|'image'|'speech'
  content: string               // text or LaTeX; for 'speech' the narration text
  box: { x: number; y: number; w: number; h: number }   // normalised 0..1 of slide
  fontFrac: number              // cap height as fraction of slide height
  importance: number            // 1..5 (conclusion & equation default 5)
}
interface Slide { id: string; elements: SlideElement[]; theme: 'light'|'dark'|'highContrast' }
interface Frame { slideId: string; index: number; elements: SlideElement[] } // split slides
```
Ship 4 hand-authored lecture slides (physics equation + diagram, CS algorithm, biology labelled diagram, economics chart with conclusion), authored as JSON.

### 5.1 Deck import — "Test your presentation" (required, PDF first)
- **PDF** via pdf.js: for each page, `getTextContent()` gives text items with transforms → font height and position. Group items into blocks (same line ±0.5 line height, then vertical gaps < 1.2 × line height). Each block becomes an element with a box normalised to the page and `fontFrac = glyph height / page height`.
- Images: use `getOperatorList()` to find image paint ops and their transforms → `image` elements (stretch; if skipped, render the page bitmap as a background and only reflow text blocks).
- Heuristic roles: largest font near the top → title; blocks with math glyphs (=, ∑, ∫, Greek, super/subscript patterns) → equation; last block or one starting "So/Therefore/Key/Takeaway" → conclusion; short blocks overlapping an image → label; the rest → body. Default importance by role; the user can click any element to toggle critical.
- Speech: an optional textarea per slide for speaker notes (or PPTX notes) → `speech` element.
- **PPTX** (stretch): unzip with JSZip, read `ppt/slides/slideN.xml` shapes (`a:off`, `a:ext`, `a:rPr sz`) and `notesSlides` for narration.
- Never upload anywhere: all parsing happens in the browser.

### 5.2 Compiler output
- **Present**: presenter mode renders the compiled frames.
- **Download**: export compiled frames as a PDF (render each frame to canvas → jsPDF), plus a one-page "room report" (IDC heatmap before/after, repairs applied, recommendations, any coverage that can't be reached).

## 6. Perception engine (`engine/perception.ts`)
For each seat s and visual element e:

**availability(s, e) = legibility × visibleFraction × contrastFactor × viewAngleFactor**

### 6.1 Legibility (visual angle)
- Character height on the screen: `hM = fontFrac × screen.heightM`
- Distance d = |eye − element centre on screen|
- Visual angle in arcmin: `θ = 2·atan(hM / 2d) × (180/π) × 60`
- Foreshortening: multiply hM by cos(horizontal off-axis angle)
- Legibility: 0 if θ < 10′, 1 if θ ≥ 20′, linear in between. (Human-factors guidance treats ~16–24′ as the preferred minimum character height for reading; 10′ is the practical floor.)
- Equations get a 1.25× stricter threshold (subscripts and superscripts are smaller than cap height).

### 6.2 Visible fraction (sightlines)
- Sample a 3×3 grid of points inside the element's box on the screen plane.
- Ray from eye to each point; blocked if it hits any occluder box or another seat's head sphere (a seat in front).
- visibleFraction = unblocked / 9.

### 6.3 Contrast (ambient light + glare)
- Ambient illuminance on the screen E (lux) = Σ lights on + window daylight contribution (depends on sun elevation and whether blinds are down).
- Ambient-reflected luminance `La = E × reflectance / π`.
- Contrast ratio `CR = (Lscreen + La) / La` (light theme uses Lscreen; dark theme text contrast handled the same way with its text luminance).
- contrastFactor: 1 if CR ≥ 7, 0 if CR ≤ 1.5, log-linear between.
- **Glare hotspot**: reflect the sun direction about the screen normal. Seats whose eye vector lies within 12° of the reflected ray get an extra ×0.3 on elements in the hotspot region (computed per sample point). This is what makes "2 pm" visibly different from "9 am".

### 6.4 Viewing angle
- Horizontal off-axis > 60° → 0; 45–60° linear falloff.
- Vertical angle to element (looking up) > 35° → linear falloff to 0 at 50°. This penalises front rows when content moves to the top of a tall screen. It is the reason the naive average-maximiser harms the front row (see §8).

### 6.5 Speech (`engine/acoustics.ts`) — simplified STI with reverberation and noise
- Room has `rt60S` (reverberation time, default 0.8 s for a lecture hall; preset-specific; editable).
- Speech level at seat: direct `Ld = L1 − 20·log10(d)` plus a diffuse reverberant field `Lr` from the room's absorption (Sabine: `A = 0.161·V / rt60`, `Lr = L1 + 10·log10(16π / A)`, approximated with L1 as the talker's level at 1 m incl. mic gain). Total speech `Ls = 10·log10(10^(Ld/10) + 10^(Lr/10))`.
- Noise at seat: energy-sum of each source `Ln_i − 20·log10(d_i)` plus a background floor (35 dB).
- Modulation transfer for each of the 14 STI modulation frequencies F (0.63–12.5 Hz):
  `m(F) = [1 / sqrt(1 + (2πF·rt60/13.8)²)] × [1 / (1 + 10^(−SNR/10))]`
  → apparent SNR `= 10·log10(m / (1 − m))`, clipped to ±15 dB → transmission index `(SNRapp + 15)/30` → STI = mean over F (single broadband approximation, no octave-band weighting). This is the classic Houtgast–Steeneken formulation, simplified.
- Speech availability: 0 at STI ≤ 0.3, 1 at STI ≥ 0.6, linear between (0.6 ≈ "good").
- Label speech numbers in the UI as "estimate ± uncertainty" (show a ±0.05 STI band).
- If captions are on, speech availability = max(speech, availability of the caption element), where the caption is a normal visual element and is subject to the same sightline and legibility rules. Captions placed at the bottom of a flat room get blocked by heads, so the optimiser must learn to place them high.

### 6.6 IDC (Information Delivery Coverage)
`IDC_s = 100 × Σ_e w_e × a(s,e) / Σ_e w_e`, computed per frame; a split slide uses each element's best frame (the element is delivered once across the frames). Information loss = 100 − IDC. Show per-element before/after tables in the seat inspector.

Performance target: 120 seats × 10 elements × 9 rays < 50 ms in the worker.

## 7. Repairs (`engine/repairs.ts`)
Each repair returns a new (slide, room-settings) pair. Never removes content.
| Repair | Effect | Typical trade-off |
|---|---|---|
| `enlarge(e, factor)` | fontFrac × factor (1.25/1.5/2) | needs space; may force a split |
| `move(e, region)` | relocate to a free region (top band, left, right, centre) | top band hurts the front row's vertical angle |
| `split(slide)` | 2 frames, elements distributed, all enlarged to fill | more frames for everyone (small cost to pacing, scored 0) |
| `theme(highContrast)` | improves CR | none (strictly dominant under glare) |
| `captions(on, position)` | adds a caption element for speech | occupies screen space |
| `blind(windowId, down)` | recommendation: removes sun glare | flagged "needs human action" |
| `lights(rowId, off)` | recommendation: reduces ambient on screen | flagged "needs human action" |
| `mic(+6 dB)` | recommendation: raises speech | flagged "needs human action" |
Layout repairs are auto-applied; environment repairs are recommendations the presenter can accept (and the sim then shows the result).

Layout feasibility: elements may not overlap; boxes must stay inside a 5% safe margin. Use a simple grid packer.

## 8. Optimiser (`engine/optimise.ts`)
Two optimisers on the same search space, so the comparison is fair.

**A. Naive — maximise average.** Beam search (width 8, depth 4) over repair sequences, objective = mean seat score.

**B. Percept — leximin with no-regression.**
Objective: `max_x min_s IDC_s(x)`, extended lexicographically (compare plans by their ascending-sorted IDC vectors: higher worst seat wins, ties broken by the next worst, etc.).
Hard constraints:
1. **Seat no-regression:** for every seat, `IDC_new(s) ≥ IDC_base(s) − ε` (ε = 1 point).
2. **Critical-element no-regression:** for every seat and every critical element that was accessible (a ≥ 0.7) at baseline, it stays accessible. Closes the loophole where a seat trades a key equation for two minor labels and still "improves".
3. **Content preservation:** every original element appears in at least one frame (asserted, not optimised).
4. **Time budget:** at most `maxFramesPerSlide` (default 2) frames per slide; user-adjustable.
5. **Hardware:** environment repairs only for things that exist in the room (no blinds → no blind repair).
Same beam search; reject any plan that violates a constraint.

**C. Common practice baseline — "share the slides + turn on captions".** Default captions at the bottom, original layout, plus a note that seats can open the original deck on their own device. Score it with the same engine (personal-device access isn't counted as delivery in the room). Percept must beat this, not just the untouched room.

**Output for each:** worst-seat IDC, mean IDC, seats made worse, critical elements lost (count), repairs applied with a one-line "why" each.

**Impossible report.** If Percept's worst seat stays below the target (default 0.85), list each seat below target and the element(s) still lost, with the reason ("pillar blocks every screen region from R6-C1", "speech below STI 0.3 even with captions, captions themselves blocked"). Suggest the physical change that would fix it. Never fake success.

Design the scenarios so the naive optimiser really does harm seats (it will push content to the top band and enlarge until the front row's vertical-angle penalty and the side seats' foreshortening bite). Verify with tests.

## 9. Scenarios (`engine/scenarios.ts`)
1. **The pillar hall** — 10×12 flat room, pillar in row 4 left-of-centre, equation slide.
2. **2 pm glare** — west windows, sun low, light theme, labelled-diagram slide.
3. **Noisy AC** — AC at the back-right at 62 dB, quiet lecturer with no mic, algorithm slide with key narration.
4. **Flat room, full house** — 14 rows flat, every head blocks the bottom third, chart slide with conclusion at the bottom.
5. **Impossible** — pillar directly between the screen and the back-left corner seats plus the AC beside them; Percept must report what can't be fixed.

## 10. UI
Layout: left 60% 3D twin; right 40% stacked panels.

- **3D twin**: room, screen showing the live slide texture, seats coloured by information loss, draggable occluders (drei TransformControls on the ground plane), sun direction arrow, toggles for lights/blinds, noise sources as pulsing spheres. Camera presets: overview, lecturer, selected seat.
- **"Break the room" toolbar**: Add pillar · Add standing person · Time of day slider (8:00–18:00) · AC noise slider · Lights on/off · Mic on/off · Scenario dropdown · Reset.
- **Seat map**: top-down grid heatmap with the IDC % on hover; click a seat to select. Accessible by design: a colour-blind-safe ramp (viridis-style, not red/green), hatch patterns for the < 50% and 50–85% bands, the number printed in each cell at sufficient zoom, and a "table view" toggle listing every seat with IDC and lost elements (sortable).
- **Seat POV**: the slide as that seat sees it. Elements blurred in proportion to the legibility deficit, blocked regions masked by projected occluder silhouettes, glare as a white gradient, and a "speech" bar showing STI. A toggle switches before/after repair. This is the money shot.
- **Optimiser panel**: three columns — Original · Maximise average · Percept. Each shows a mini heatmap, worst seat %, mean %, and "seats made worse" (red if > 0). The repair list with reasons. A big "Repair the room" button animates the transition.
- **Impossible report**: a modal card when the target can't be met.
- **Presenter mode**: full-screen repaired slide (with frames) plus captions placed where the optimiser chose; arrow keys move between frames. Captions: live via Web Speech API in Chrome; fallback to the speaker-notes transcript, advanced per frame (works in every browser and offline). Note in the UI that Chrome's recognition may use server processing.
- **Companion link**: a persistent short URL (shown on the title slide and the room report) to the compiled deck, offered before the lecture. Not counted in IDC.
- **Back-seat check** (stretch, high value): upload or take a photo from a seat → tesseract.js OCR on the screen region → compare recognised tokens with the source elements → "measured availability" vs "predicted availability" for that seat. Shows the model is grounded in reality.

Copy tone: calm, precise, no hype. Always say "estimated".

## 10.1 Validation (small, real, honest)
- **Camera check**: back-seat photos of the original vs compiled slide, OCR token recall per element, compared with predicted availability. Report the correlation over all photos.
- **Reading test**: 3–5 consenting friends sit in 3 seats (front, middle, back-corner) and read the key equation/conclusion aloud from the original and the compiled slide; record correct/incorrect. Small n; present as a sanity check, not a study.

## 11. Honest limitations (put in the README and the video)
- Availability is an estimate of whether information physically reaches a seat, not of comprehension.
- The acoustics are a simplified SNR→STI model, not a full room-acoustics simulation; speaker tuning is a recommendation, not automatic control.
- Glare and contrast use simplified photometry.
- It does not replace assistive technology or accommodations; it reduces how often people need them.

## 12. What's new (claim carefully)
We do not claim to have invented digital twins, adaptive slides or captions. Prior work covers parts: AV-Twin (audiovisual digital twins), ASPIRE and Presentation A11y (live presentation accessibility feedback), and patents on resizing slide content by viewing distance. Percept's contribution is the combination: **spatially aware presentation compilation — seat-level Information Delivery Coverage across visual and spoken channels → cross-channel recovery → leximin optimisation with seat-level and critical-element no-regression guarantees → an honest infeasibility report.** It is benchmarked against common practice (share the slides + captions), not just the untouched room. Don't claim zero overlap with other entrants' submissions; they haven't been published.
