# Tasks: Dependency Graveyard

## Task 1 — Project Scaffold

- [x] 1.1 Initialise Vite + React 18 + TypeScript strict project (`npm create vite@latest`)
- [x] 1.2 Install runtime dependencies: `react`, `react-dom`
- [x] 1.3 Install dev dependencies: `vitest`, `@vitest/coverage-v8`, `fast-check`, `eslint`, `typescript`
- [x] 1.4 Configure `vite.config.ts` with `base: './'` and vitest inline config
- [x] 1.5 Create `vitest.config.ts` with environment `jsdom`
- [x] 1.6 Configure `tsconfig.json` and `tsconfig.node.json` with strict mode
- [x] 1.7 Add npm scripts: `dev`, `build`, `preview`, `typecheck`, `test`, `test:watch`, `lint`
- [x] 1.8 Create `public/favicon.svg` (a minimal tombstone SVG)
- [x] 1.9 Create `index.html` as the Vite entry point
- [x] 1.10 Verify `npm run typecheck` and `npm run test` both exit 0 on the empty scaffold

---

## Task 2 — Core Types and Fetcher

- [x] 2.1 Create `src/core/types.ts` with all shared types
- [x] 2.2 Create `src/core/fetcher.ts` implementing `withTimeout`
- [x] 2.3 Create `src/core/__tests__/fetcher.test.ts`
- [x] 2.4 Run `npm run typecheck` — 0 errors

---

## Task 3 — Semver Module

- [x] 3.1 Create `src/core/semver.ts`
- [x] 3.2 Create `src/core/__tests__/semver.test.ts`
- [x] 3.3 Add fast-check PBT for P7
- [x] 3.4 Add fast-check PBT for P8
- [x] 3.5 Run `npm run typecheck` and `npm run test`

---

## Task 4 — Parsing and Validation

- [x] 4.1 Create `src/core/registry.ts` (parsing only)
- [x] 4.2 Handle edge cases in `parseManifest`
- [x] 4.3 Create `src/core/__tests__/registry.test.ts`
- [x] 4.4 Run `npm run typecheck` and `npm run test`

---

## Task 5 — Fetch Clients

- [x] 5.1 Add `fetchPackument` to `src/core/registry.ts`
- [x] 5.2 Create `src/core/downloads.ts`
- [x] 5.3 Create `src/core/osv.ts`
- [x] 5.4 Create `src/core/github.ts`
- [x] 5.5 Add fetch-client unit tests
- [x] 5.6 Verify 429 and 5xx responses produce typed errors
- [x] 5.7 Run `npm run typecheck` and `npm run test`

---

## Task 6 — Classification

- [x] 6.1 Create `src/core/classify.ts`
- [x] 6.2 Implement `classifyAll`
- [x] 6.3 Create `src/core/__tests__/classify.test.ts`
- [x] 6.4–6.9 Add fast-check PBTs P1–P3, P11–P13
- [x] 6.10 Run `npm run typecheck` and `npm run test`

---

## Task 7 — Haunting Score

- [x] 7.1 Create `src/core/score.ts`
- [x] 7.2 Create `src/core/__tests__/score.test.ts`
- [x] 7.3–7.5 Add fast-check PBTs P4–P6
- [x] 7.6 Run `npm run typecheck` and `npm run test`

---

## Task 8 — Report and Share Codec

- [x] 8.1 Create `src/core/replacements.ts`
- [x] 8.2 Create `src/core/report.ts`
- [x] 8.3 Create `src/core/share.ts`
- [x] 8.4 Create `src/core/__tests__/report.test.ts`
- [x] 8.5 Add fast-check PBT P10
- [x] 8.6 Create `src/core/__tests__/share.test.ts`
- [x] 8.7 Add fast-check PBT P9
- [x] 8.8 Run `npm run typecheck` and `npm run test`

---

## Task 9 — UI Shell and Design Tokens

- [x] 9.1 Create `src/ui/styles/tokens.css` with all `--dg-*` custom properties
- [x] 9.2 Create `src/ui/styles/global.css`
- [x] 9.3 Create `src/ui/main.tsx`
- [x] 9.4 Create `src/ui/components/App.tsx` (stubbed)
- [x] 9.5 Create `src/ui/hooks/useScan.ts`
- [x] 9.6 Create `src/ui/hooks/useShare.ts`
- [x] 9.7 Create `src/ui/hooks/useReducedMotion.ts`
- [x] 9.8 Run `npm run typecheck` — 0 errors

---

## Task 10 — Graveyard Scene and Creatures

- [x] 10.1 Create `Graveyard.tsx` as SVG scene root
- [x] 10.2 Create `Graveyard.css`
- [x] 10.3 Create `ScoreDisplay.tsx` (moon-phase gauge)
- [x] 10.4 Create `Tombstone.tsx`
- [x] 10.5 Create `Zombie.tsx`
- [x] 10.6 Create `Vampire.tsx`
- [x] 10.7 Create `Ghost.tsx`
- [x] 10.8 Create `Lantern.tsx`
- [x] 10.9 Add Unknown creature rendering
- [x] 10.10 Verify accessibility + no hardcoded hex
- [x] 10.11 Run `npm run typecheck`

---

## Task 11 — Input Panel

- [x] 11.1 Create `InputPanel.tsx` with four input methods
- [x] 11.2 Implement inline validation errors
- [x] 11.3 Create `InputPanel.css`
- [x] 11.4 Render loading ("digging") state
- [x] 11.5 Render empty state
- [x] 11.6 Render error state
- [x] 11.7 Provide at least four sample projects
- [x] 11.8 Run `npm run typecheck`

---

## Task 12 — Autopsy Panel

- [x] 12.1 Create `AutopsyModal.tsx`
- [x] 12.2 Display all required fields
- [x] 12.3 Implement resurrection ritual section
- [x] 12.4 Implement focus trap
- [x] 12.5 Create `AutopsyModal.css`
- [x] 12.6 Run `npm run typecheck`

---

## Task 13 — Table View and Filter/Sort

- [x] 13.1 Create `TableView.tsx`
- [x] 13.2 Create `TableView.css`
- [x] 13.3 Create `FilterBar.tsx`
- [x] 13.4 Create `FilterBar.css`
- [x] 13.5 Add sort controls
- [x] 13.6 Implement view toggle in `App.tsx`
- [x] 13.7 Verify data parity
- [x] 13.8 Run `npm run typecheck`

---

## Task 14 — Shareable URL and Export

- [x] 14.1 Wire `useShare.ts` fully
- [x] 14.2 Test GitHub URL round-trip
- [x] 14.3 Test content round-trip
- [x] 14.4 Add "Export death certificate" button
- [x] 14.5 Verify completeness
- [x] 14.6 Run `npm run typecheck`

---

## Task 15 — Ambient Sound (Optional)

- [x] 15.1 Add sound toggle button (off by default)
- [x] 15.2 Create Web Audio API synthesiser
- [x] 15.3 Ensure audio starts only on explicit user gesture
- [x] 15.4 Ensure no audio on page load
- [x] 15.5 Run `npm run typecheck`

---

## Task 16 — Landing Hero Scene

- [x] 16.1 Build full-width SVG night graveyard hero with moon, fog layers, iron gate, dead trees
- [x] 16.2 Display pitch line "Your package.json is a graveyard. See which dependencies are already dead."
- [x] 16.3 Create `src/data/samples/legacy.json` (2016-era Express app)
- [x] 16.4 Create `src/data/samples/midage.json` (mid-age React app)
- [x] 16.5 Create `src/data/samples/modern.json` (modern healthy app)
- [x] 16.6 Wire sample buttons to scan without network request
- [x] 16.7 Run `npm run typecheck`

---

## Task 17 — Mascot: Mort

- [x] 17.1 Create `src/ui/components/Mort.tsx` as inline SVG component
- [x] 17.2 Show Mort in header, loading state, empty state
- [x] 17.3 Implement digging animation with package name + progress count
- [x] 17.4 Reflect haunting score band in Mort's lantern colour
- [x] 17.5 Update `public/favicon.svg` to include Mort
- [x] 17.6 Run `npm run typecheck`

---

## Task 18 — Resurrection Rituals (What-If)

- [x] 18.1 Create `src/core/rituals.ts` with `applyRitual`, `undoAllRituals`, `patchedManifest`
- [x] 18.2 Create `src/core/__tests__/rituals.test.ts` with unit + fast-check PBTs:
      - Applying a ritual never increases the score
      - Undoing all rituals returns original report exactly
- [x] 18.3 Add "Perform the ritual" button to `AutopsyModal.tsx`
- [x] 18.4 Animate creature dissolving (lantern rises) on ritual activation
- [x] 18.5 Animate haunting score down in what-if overlay
- [x] 18.6 Create `RitualsTray.tsx` with copy-all, download patched package.json, undo-per-ritual
- [x] 18.7 Run `npm run typecheck` and `npm run test`

---

## Task 19 — Honest Data Popover

- [x] 19.1 Create `HowWeJudge.tsx` popover component explaining thresholds and data sources
- [x] 19.2 Trigger from a button near the score display
- [x] 19.3 Run `npm run typecheck`

---

## Task 20 — MCP Server

- [x] 20.1 Create `mcp/package.json`
- [x] 20.2 Create `mcp/index.ts`
- [x] 20.3 Create `mcp/tools/exhume.ts`
- [x] 20.4 Create `mcp/tools/autopsy.ts`
- [x] 20.5 Verify module boundary compliance
- [x] 20.6 Run `npm run typecheck`

---

## Task 21 — GitHub Pages Workflow and README

- [x] 21.1 Create `.github/workflows/deploy.yml`
- [x] 21.2 Verify `vite.config.ts` has `base: './'`
- [x] 21.3 Create `README.md`
- [x] 21.4 Verify `LICENSE` file exists
- [x] 21.5 Run final `npm run typecheck` and `npm run test`
