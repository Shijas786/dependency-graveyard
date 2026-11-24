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

_Requirements: (scaffold only — enables all subsequent tasks)_

---

## Task 2 — Core Types and Fetcher

- [x] 2.1 Create `src/core/types.ts` with all shared types: `Fetcher`, `Result<T,E>`, `AppError`, `AppErrorCode`, `CveSeverity`, `CveRecord`, `PackumentSummary`, `PackageFacts`, `ManifestEntry`, `ParsedManifest`, `CreatureKind`, `Classification`, `Creature`, `GraveyardReport`, `ShareState`, `ScoreInput`
- [x] 2.2 Create `src/core/fetcher.ts` implementing `withTimeout(fetcher, timeoutMs)` that wraps any `Fetcher` with an `AbortController` and returns `Result<Response, AppError>` on timeout
- [x] 2.3 Create `src/core/__tests__/fetcher.test.ts` with unit tests for timeout behaviour (mock fetcher that never resolves, mock fetcher that resolves within limit)
- [x] 2.4 Run `npm run typecheck` — 0 errors

_Requirements: 3.2_

---

## Task 3 — Semver Module

- [x] 3.1 Create `src/core/semver.ts` implementing `stripRange`, `semverGt`, and `majorsBehind`
- [x] 3.2 Create `src/core/__tests__/semver.test.ts` with unit tests covering: equal versions, patch/minor/major increments, pre-release versions, `0.x` packages, range prefixes (`^`, `~`, `>=`, `>`, `=`)
- [x] 3.3 Add fast-check PBT for property **P7** (majorsBehind non-negative) _(Property: P7)_
- [x] 3.4 Add fast-check PBT for property **P8** (majorsBehind zero for equal/newer) _(Property: P8)_
- [x] 3.5 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 4.4, 2.2_

---

## Task 4 — Parsing and Validation

- [x] 4.1 Create `src/core/registry.ts` implementing `resolveInstalledVersion` (uses `stripRange` from semver) and `parseManifest(text: string): Result<ParsedManifest, AppError>` (no fetch yet — pure parsing only)
- [x] 4.2 Handle edge cases in `parseManifest`: invalid JSON → `PARSE_ERROR`; no `dependencies`/`devDependencies` → `NO_DEPENDENCIES`; git URLs, `file:` paths, `*` specs → `UNSUPPORTED_VERSION_SPEC` warning; deduplication (prefer `dependencies` over `devDependencies`); truncation at 500 entries
- [x] 4.3 Create `src/core/__tests__/registry.test.ts` with unit tests for all parsing edge cases
- [x] 4.4 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 2.1, 2.2, 2.3, 1.1, 1.2_

---

## Task 5 — Fetch Clients

- [x] 5.1 Add `fetchPackument(name, fetcher)` to `src/core/registry.ts` — fetches `registry.npmjs.org/<name>`, parses packument into `PackumentSummary`, wraps all errors as typed `AppError` results
- [x] 5.2 Create `src/core/downloads.ts` implementing `fetchWeeklyDownloads(name, fetcher)`
- [x] 5.3 Create `src/core/osv.ts` implementing `fetchVulnerabilities(packages, fetcher)` with `querybatch` and 100-package batch split; maps CVSS scores to `CveSeverity` per the thresholds in Requirement 4.3
- [x] 5.4 Create `src/core/github.ts` implementing `fetchGithubPackageJson(repoUrl, fetcher)` — tries `main` then `master`; returns `GITHUB_NOT_FOUND` on double 404
- [x] 5.5 Add fetch-client unit tests to `src/core/__tests__/registry.test.ts`, create `src/core/__tests__/downloads.test.ts`, `src/core/__tests__/osv.test.ts`, `src/core/__tests__/github.test.ts` — all using injected mock fetchers returning fixture JSON
- [x] 5.6 Verify 429 and 5xx responses produce `FETCH_RATE_LIMITED` / `FETCH_SERVER_ERROR` errors (not throws)
- [x] 5.7 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 1.3, 4.1, 4.2, 4.3_

---

## Task 6 — Classification

- [x] 6.1 Create `src/core/classify.ts` implementing `classifyPackage(facts: PackageFacts): Classification` — applies thresholds from Requirements 4.1–4.5 and priority from 4.6
- [x] 6.2 Implement `classifyAll(factsMap)` returning `Creature[]` including Unknown creatures for failed fetches
- [x] 6.3 Create `src/core/__tests__/classify.test.ts` with unit tests for each creature kind, boundary values (exactly 3 years, exactly 2 majors behind), and multi-condition priority
- [x] 6.4 Add fast-check PBT for property **P1** (classification is total) _(Property: P1)_
- [x] 6.5 Add fast-check PBT for property **P2** (classification is deterministic) _(Property: P2)_
- [x] 6.6 Add fast-check PBT for property **P3** (display priority holds) _(Property: P3)_
- [x] 6.7 Add fast-check PBT for property **P11** (per-package failure isolation) _(Property: P11)_
- [x] 6.8 Add fast-check PBT for property **P12** (Tombstone threshold exactness) _(Property: P12)_
- [x] 6.9 Add fast-check PBT for property **P13** (Ghost threshold exactness) _(Property: P13)_
- [x] 6.10 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 3.3, 3.7_

---

## Task 7 — Haunting Score

- [x] 7.1 Create `src/core/score.ts` implementing `computeScore(creatures: Creature[]): number` per the precise formula in `design.md`
- [x] 7.2 Create `src/core/__tests__/score.test.ts` with unit tests: all Lanterns → 0; all Zombies → 100; mixed; all Unknown → 0; single package; maximum Ghost (5+ majors)
- [x] 7.3 Add fast-check PBT for property **P4** (score bounded [0,100]) _(Property: P4)_
- [x] 7.4 Add fast-check PBT for property **P5** (score monotonic) _(Property: P5)_
- [x] 7.5 Add fast-check PBT for property **P6** (score empty-safe) _(Property: P6)_
- [x] 7.6 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 5.1, 5.2, 5.3_

---

## Task 8 — Report and Share Codec

- [x] 8.1 Create `src/core/replacements.ts` with a curated map of at least 10 well-known deprecated/abandoned packages to their modern replacements; implement `getSuggestedReplacement(name)`
- [x] 8.2 Create `src/core/report.ts` implementing `generateDeathCertificate(report: GraveyardReport): string` — Markdown output including every package exactly once (Requirements 12.2, 12.3)
- [x] 8.3 Create `src/core/share.ts` implementing `encodeShareState` and `decodeShareState` using URL-safe Base64 and JSON; handle `github` and `content` modes
- [x] 8.4 Create `src/core/__tests__/report.test.ts` with unit tests: all packages appear in output; Unknown packages appear; header contains scan date and score
- [x] 8.5 Add fast-check PBT for property **P10** (death certificate completeness) _(Property: P10)_
- [x] 8.6 Create `src/core/__tests__/share.test.ts` with unit tests for both modes and malformed fragment handling
- [x] 8.7 Add fast-check PBT for property **P9** (share codec round-trip) _(Property: P9)_
- [x] 8.8 Run `npm run typecheck` and `npm run test` — both exit 0

_Requirements: 7.2, 11.1, 11.2, 11.3, 12.1, 12.2, 12.3_

---

## Task 9 — UI Shell and Design Tokens

- [ ] 9.1 Create `src/ui/styles/tokens.css` with all `--dg-*` custom properties from `haunted-design-system.md`
- [ ] 9.2 Create `src/ui/styles/global.css` with base reset, body background (`--dg-sky-deep`), font defaults, and the `prefers-reduced-motion` animation kill-switch
- [ ] 9.3 Create `src/ui/main.tsx` as the React entry point
- [ ] 9.4 Create `src/ui/components/App.tsx` as the root component — renders `InputPanel`, `Graveyard`, `FilterBar`, and `TableView` (stubbed); wires `useScan` and `useShare` hooks
- [ ] 9.5 Create `src/ui/hooks/useScan.ts` orchestrating the full scan pipeline: parse → concurrent fetch (max 6) → classify → score; exposes `{ status, creatures, score, errors, scan }`
- [ ] 9.6 Create `src/ui/hooks/useShare.ts` syncing `ShareState` to/from `window.location.hash` on mount and on scan completion
- [ ] 9.7 Create `src/ui/hooks/useReducedMotion.ts` returning the current `prefers-reduced-motion` media query value
- [ ] 9.8 Run `npm run typecheck` — 0 errors

_Requirements: 6.5, 6.7, 6.8, 6.9, 11.1, 11.2_

---

## Task 10 — Graveyard Scene and Creatures

- [ ] 10.1 Create `src/ui/components/Graveyard/Graveyard.tsx` as the SVG scene root with `role="list"`, dark sky/ground layout, and `ScoreDisplay`
- [ ] 10.2 Create `src/ui/components/Graveyard/Graveyard.css` with scene layout styles using only `--dg-*` tokens
- [ ] 10.3 Create `src/ui/components/Graveyard/ScoreDisplay.tsx` with `aria-label="Haunting score: <n> out of 100"` and colour interpolation between `--dg-score-safe` and `--dg-score-doom`
- [ ] 10.4 Create `src/ui/components/Graveyard/creatures/Tombstone.tsx` — engraved name, "Last seen YYYY", static, `role="img"`, `aria-label`, `tabIndex={0}`, Enter/Space handler
- [ ] 10.5 Create `src/ui/components/Graveyard/creatures/Zombie.tsx` — sickly green, slow horizontal sway (respects reduced motion), `role="img"`, `aria-label`, keyboard handler
- [ ] 10.6 Create `src/ui/components/Graveyard/creatures/Vampire.tsx` — size/colour driven by `topSeverity`, idle still with hover wing-flap, `role="img"`, `aria-label`, keyboard handler
- [ ] 10.7 Create `src/ui/components/Graveyard/creatures/Ghost.tsx` — opacity driven by `majorsBehind`, slow vertical drift (respects reduced motion), `role="img"`, `aria-label`, keyboard handler
- [ ] 10.8 Create `src/ui/components/Graveyard/creatures/Lantern.tsx` — warm gold glow, flame-flicker animation (respects reduced motion), `role="img"`, `aria-label`, keyboard handler
- [ ] 10.9 Add Unknown creature rendering in `Graveyard.tsx`: muted appearance with warning icon, non-interactive
- [ ] 10.10 Verify all creature components: no hardcoded hex values; all interactive elements keyboard-reachable; animations wrapped in `prefers-reduced-motion`
- [ ] 10.11 Run `npm run typecheck` — 0 errors

_Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 3.7_

---

## Task 11 — Input Panel

- [ ] 11.1 Create `src/ui/components/InputPanel/InputPanel.tsx` with four input methods: paste textarea, file upload `<input type="file">`, GitHub URL text input, sample picker `<select>` or button group
- [ ] 11.2 Implement inline validation errors for: invalid JSON, no dependencies, unsupported version specs, file too large (> 1 MB), invalid GitHub URL format
- [ ] 11.3 Create `src/ui/components/InputPanel/InputPanel.css` using only `--dg-*` tokens
- [ ] 11.4 Render the loading ("digging") state while `useScan.status === 'scanning'` — per-package progress, scene non-interactive
- [ ] 11.5 Render the empty state when `useScan.status === 'idle'`
- [ ] 11.6 Render the error state when `useScan.status === 'error'` — human-readable explanation and retry button
- [ ] 11.7 Provide at least four sample projects in the sample picker (curated package.json content embedded or fetched from raw.githubusercontent.com)
- [ ] 11.8 Run `npm run typecheck` — 0 errors

_Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 6.7, 6.8, 6.9_

---

## Task 12 — Autopsy Panel

- [ ] 12.1 Create `src/ui/components/AutopsyModal/AutopsyModal.tsx` with `role="dialog"`, `aria-labelledby` pointing to the package name heading
- [ ] 12.2 Display all required fields: package name + installed version, latest version, last publish date, weekly downloads, deprecation message (if any), all CVEs (ID, summary, severity, CVSS score, osv.dev link), majors behind, all matched classification conditions
- [ ] 12.3 Implement resurrection ritual section: curated replacement from `getSuggestedReplacement` (or `@latest` fallback); `npm install` command in `--dg-font-mono` code block with copy button
- [ ] 12.4 Implement focus trap: on open, focus moves to first interactive element; on close (Escape or close button), focus returns to the triggering creature; Tab cycles within the modal
- [ ] 12.5 Create `src/ui/components/AutopsyModal/AutopsyModal.css` using only `--dg-*` tokens
- [ ] 12.6 Run `npm run typecheck` — 0 errors

_Requirements: 7.1, 7.2, 7.3, 7.4_

---

## Task 13 — Table View and Filter/Sort

- [ ] 13.1 Create `src/ui/components/TableView/TableView.tsx` as a semantic `<table>` with columns: Package, Type, Status, Downloads, Latest Version, Majors Behind; each row opens the autopsy panel on Enter/click
- [ ] 13.2 Create `src/ui/components/TableView/TableView.css` using only `--dg-*` tokens
- [ ] 13.3 Create `src/ui/components/FilterBar/FilterBar.tsx` with one filter button per creature kind (all, tombstone, zombie, vampire, ghost, lantern, unknown); buttons use `aria-pressed`
- [ ] 13.4 Create `src/ui/components/FilterBar/FilterBar.css` using only `--dg-*` tokens
- [ ] 13.5 Add sort controls to `FilterBar` or a sibling component: Name A→Z/Z→A, Threat level high→low/low→high, Downloads desc
- [ ] 13.6 Implement view toggle (graveyard scene ↔ table view) in `App.tsx`; toggling preserves filter state, sort state, and does not reset scroll position in the hidden view
- [ ] 13.7 Verify data parity: `TableView` shows the same packages and statuses as the graveyard scene under the same filter/sort
- [ ] 13.8 Run `npm run typecheck` — 0 errors

_Requirements: 8.1, 8.2, 8.3, 8.4, 9.1, 9.2, 9.3, 10.1, 10.2, 10.3_

---

## Task 14 — Shareable URL and Export

- [ ] 14.1 Wire `useShare.ts` fully: encode on scan completion, decode on page load and auto-trigger scan
- [ ] 14.2 Test GitHub URL round-trip: scan from a GitHub URL, copy the browser URL, reload — scan resumes automatically
- [ ] 14.3 Test content round-trip: scan from pasted JSON, copy the browser URL, reload — scan resumes automatically
- [ ] 14.4 Add "Export death certificate" button to `App.tsx`; on click, call `generateDeathCertificate` and trigger download of `death-certificate.md` via a `Blob` URL
- [ ] 14.5 Verify the downloaded Markdown contains every scanned package exactly once
- [ ] 14.6 Run `npm run typecheck` — 0 errors

_Requirements: 11.1, 11.2, 11.3, 12.1, 12.2, 12.3_

---

## Task 15 — Ambient Sound (Optional)

- [ ] 15.1 Add a sound toggle button (off by default) to `App.tsx`
- [ ] 15.2 Create a Web Audio API synthesiser (no external audio files) that plays ambient graveyard atmosphere, varying timbre and intensity with the haunting score
- [ ] 15.3 Ensure audio starts only on explicit user gesture (button click); stops immediately when toggled off
- [ ] 15.4 Ensure no audio is started on page load or scan completion without user interaction
- [ ] 15.5 Run `npm run typecheck` — 0 errors

_Requirements: 13.1, 13.2, 13.3_

---

## Task 16 — MCP Server

- [ ] 16.1 Create `mcp/package.json` with `"type": "module"` and `mcp` as `main`
- [ ] 16.2 Create `mcp/index.ts` as the stdio MCP entry point; registers the two tools and starts the server
- [ ] 16.3 Create `mcp/tools/exhume.ts` implementing `exhume_dependencies`: accepts `package_json` string, runs the full parse → fetch → classify → score pipeline using Node.js `fetch` as the Fetcher, returns structured JSON result
- [ ] 16.4 Create `mcp/tools/autopsy.ts` implementing `autopsy`: accepts `name` and `version`, fetches health data for the single package, returns structured autopsy JSON
- [ ] 16.5 Verify `mcp/` has no imports from `src/ui/`
- [ ] 16.6 Verify `src/core/` modules used by MCP have no DOM or React imports
- [ ] 16.7 Run `npm run typecheck` — 0 errors

_Requirements: 14.1, 14.2, 14.3_

---

## Task 17 — GitHub Pages Workflow and README

- [ ] 17.1 Create `.github/workflows/deploy.yml` — on push to `main`, runs `npm ci`, `npm run build`, then deploys `dist/` to GitHub Pages using `actions/deploy-pages`
- [ ] 17.2 Verify `vite.config.ts` has `base: './'` so asset paths resolve correctly on GitHub Pages
- [ ] 17.3 Create `README.md` covering: what the project is, how to run locally (`npm run dev`), how to run tests (`npm run test`), how to use the MCP server, the creature taxonomy table, and a link to the live GitHub Pages URL
- [ ] 17.4 Verify `LICENSE` file exists (MIT)
- [ ] 17.5 Run final `npm run typecheck` and `npm run test` — both exit 0

_Requirements: (delivery — no new feature requirements)_
