# Progress log

## Phase 0 — Scaffold (6 Dec, 23:20 IST)
- Vite + React 18 + TypeScript (strict), path alias `@/`, vitest, oxlint (ESLint-compatible, shipped with the Vite template) + Prettier.
- Dependencies from CLAUDE.md installed, plus framer-motion and self-hosted Inter (@fontsource-variable/inter).
- Comlink worker (`src/worker/engine.worker.ts`) answers `ping`; the placeholder page shows the reply.
- Deploy: GitHub Pages via `.github/workflows/deploy.yml` (tests + build on every push to main; `base` is `/percept/` in CI).
