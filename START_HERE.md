# Percept kit — start here

Everything Claude Code needs to build and ship Percept for Dev Winter of Creativity.
**Submit by 01:30 IST, 8 Dec** (deadline 03:30).

## What's in the kit
| File | Purpose |
|---|---|
| `CLAUDE.md` | Project instructions Claude Code reads automatically — goal, hard rules, stack, layout, definition of done |
| `docs/SPEC.md` | The full product and engine spec: IDC formula, perception and STI maths, repairs, optimiser constraints, scenarios, UI, validation, limitations |
| `docs/BUILD_PLAN.md` | Timed phases with "done when" checks and a cut list if you fall behind |
| `docs/PROMPTS.md` | Copy-paste prompt for each phase, plus a harsh-judge review prompt |
| `docs/DEMO_VIDEO_SCRIPT.md` | 2:30 video script with shot list |
| `docs/DEVPOST_SUBMISSION.md` | Every Devpost field pre-written; numbers are filled from the benchmark in Phase 7 |

## How to run it
1. `mkdir percept && cd percept && git init`
2. Copy `CLAUDE.md` and the `docs/` folder into the repo root.
3. Create a public GitHub repo and push.
4. Open Claude Code in the repo and paste the **Phase 0** prompt from `docs/PROMPTS.md`. Log in to Vercel when it asks.
5. Go phase by phase. After each one, open the deployed link and check BUILD_PLAN's "done when" yourself before the next prompt.
6. Before Phase 5, drop 3 real lecture PDFs into `/samples`.
7. Before Phase 6, take back-row phone photos of a real projected slide (original + compiled) and run the reading test with 3–5 friends.
8. Phase 7: record the video from the script, then submit.

## Three things that decide whether this wins
1. **The naive optimiser must visibly harm seats while Percept harms none.** It's the core proof. Phase 2 has tests for this; don't let them be weakened.
2. **The seat POV before/after.** It's the moment judges remember. Make it beautiful.
3. **The deployed link must work for a stranger.** Test in incognito on another device before submitting.
