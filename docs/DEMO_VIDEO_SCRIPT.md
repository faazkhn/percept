# Demo video script — target 2:30 (hard max 3:00)

Recording: screen capture at 1080p/60, OBS or QuickTime. Voiceover recorded separately in a quiet room, then laid over. Calm, confident, not hype. Background music very low. Captions burned in (an accessibility project with an uncaptioned video loses points).

Numbers in {{braces}} come from `benchmark.ts` and VALIDATION.md; Claude Code fills them in during Phase 7.

---

### 0:00–0:15 — Hook (real footage)
**Visual:** phone at the back row of a real classroom. The slide's equation is a blur; a head blocks the bottom line.
**VO:** "This is the same lecture as the front row gets. Just from twelve metres back. Two people in one room can get two different lectures, and we usually tell the one at the back to move."

### 0:15–0:30 — The idea
**Visual:** title card. *Percept — Every seat deserves the full story.* Then: a phone rotating, a webpage reflowing → cut to a room that doesn't.
**VO:** "Websites adapt to your screen. Rooms don't adapt to your seat. Percept is a spatial accessibility compiler: give it a presentation and a room, and it compiles a version where every seat gets the full story."

### 0:30–1:05 — Measure (IDC)
**Visual:** the 3D twin of the Pillar Hall scenario. The heatmap fills in. Click a back-left seat → Seat POV: the equation half hidden by the pillar, the labels blurred, the STI bar amber.
**VO:** "Percept measures Information Delivery Coverage: for every seat and every element of the slide — the equation, the labels, the conclusion, the spoken explanation — how much of it physically reaches that seat. It uses the angle text subtends at your eye, sightlines past pillars and heads, glare from the windows, and speech intelligibility from noise and reverberation. This seat gets {{SEAT_BEFORE}} percent."

### 1:05–1:30 — Break the room
**Visual:** fast cuts. Drag in a standing person → the heatmap shifts. Time-of-day slider to 14:00 → a glare streak sweeps the seats. AC slider up → the back-right turns amber.
**VO:** "You can break the room yourself. Block the screen. Move the sun. Switch on the AC. Every change is re-measured in milliseconds, and you can try it right now from our link."

### 1:30–2:05 — Repair, without sacrifice
**Visual:** the four-column comparison. Press "Compile for this room". The slide re-lays itself out: the equation slides to the upper left, labels grow, the slide splits into two frames, captions move to the top band. Heatmap → green. Then highlight the Maximise-average column: {{AVG_HARMED}} seats red.
**VO:** "Then it repairs the delivery: moving, enlarging, splitting, re-theming, captioning, and never deleting anything. Here's the important part. A normal optimiser raises the average, and quietly makes {{AVG_HARMED}} seats worse — the front row now cranes its neck. Percept optimises for the worst seat first, and it is not allowed to make any seat worse or take away a critical piece of information anyone already had. Worst seat: {{WORST_BEFORE}} to {{WORST_PERCEPT}} percent. Seats made worse: zero. It also beats the usual fix — share the slides and turn on captions — which only gets the worst seat to {{WORST_SHARE}}."

### 2:05–2:20 — Honesty + proof
**Visual:** the Impossible scenario → report card: "Seats R9-C1 and R9-C2: the pillar blocks every screen region. Suggested fix: move the screen 0.8 m right, or rotate the seating." Then a quick cut of the camera check scatter plot plus the reading-test table.
**VO:** "When it can't be fixed, Percept says so and tells you what would fix it. And we checked it against reality: back-seat photos and a small reading test matched the predictions {{VALIDATION_SUMMARY}}."

### 2:20–2:30 — Close
**Visual:** "Test your presentation" — drop a PDF in, the heatmap appears, Download compiled deck. End card: link, GitHub, tagline.
**VO:** "Drop in your own slides and see who you're losing. We don't ask people to find a better seat. We make every seat better."

---

**Shot list to capture (in this order, saves time):** real back-row footage (before/after compiled slide) · Pillar Hall overview + seat POV · break-the-room sequence · compile animation · four-column panel · impossible report · validation plots · PDF upload → download.
