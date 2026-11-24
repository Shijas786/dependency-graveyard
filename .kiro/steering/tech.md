# Tech: Dependency Graveyard

## Stack
- **Bundler/dev server**: Vite (latest stable)
- **UI**: React 18 + TypeScript strict mode
- **Styling**: Plain CSS with custom properties; no UI framework
- **Scene**: Hand-written SVG + CSS animations
- **Tests**: Vitest + fast-check (property-based)
- **MCP server**: Node.js stdio, in `mcp/`; imports `src/core` directly
- **Deploy**: GitHub Pages via GitHub Actions; `vite.config.ts` sets `base: './'`

## Commands
```
npm run dev          # Vite dev server
npm run build        # Production build to dist/
npm run preview      # Serve dist/ locally
npm run typecheck    # tsc --noEmit (strict)
npm run test         # vitest run
npm run test:watch   # vitest
npm run lint         # eslint src/
```

---

## Data Sources (all browser-callable, CORS-enabled)

### npm Registry — packument
```
GET https://registry.npmjs.org/<package>
```
Key fields: `dist-tags.latest`, `time` (map of version→ISO date, `modified` key = last publish),
`versions.<ver>.deprecated` (string if deprecated, absent if not).

### npm Downloads
```
GET https://api.npmjs.org/downloads/point/last-week/<package>
```
Response: `{ "downloads": number, "package": string, "start": string, "end": string }`

### OSV Vulnerability Query
```
POST https://api.osv.dev/v1/querybatch
Body: { "queries": [{ "package": { "name": "<pkg>", "ecosystem": "npm" }, "version": "<ver>" }] }
```
Response: `{ "results": [{ "vulns": [{ "id": string, "aliases": string[], "severity": [...] }] }] }`

Fetch individual vuln details:
```
GET https://api.osv.dev/v1/vulns/<id>
```
Key fields: `id`, `summary`, `severity[].score` (CVSS), `affected[].ranges`.

### GitHub raw file
```
GET https://raw.githubusercontent.com/<owner>/<repo>/<branch>/package.json
```
Try `main` then `master` on 404.

---

## Error & Rate-Limit Handling Rules
1. All fetches must have a 10 s timeout via `AbortController`.
2. On 429 or 5xx, surface a per-package warning; do not fail the whole scan.
3. On network error, mark the package status as `unknown` and display a warning badge.
4. Never throw unhandled promise rejections out of `src/core` — return a typed `Result<T, AppError>`.
5. Batch OSV queries: send all packages in one `querybatch` call; fall back to individual calls if the batch exceeds 100 packages.

---

## Module Boundaries
- `src/core/` — zero DOM, zero `fetch` globals; receives a `Fetcher` type `(url, init?) => Promise<Response>`.
- `src/ui/` — React components; calls `src/core` and owns the real `fetch`.
- `mcp/` — Node.js; passes Node `fetch` (18+) as the `Fetcher` to `src/core`.

---

## Testing Rules
- Every pure function in `src/core` must have Vitest unit tests.
- The following must also have **fast-check property-based tests**:
  - `src/core/semver.ts` — version comparison and "majors behind" calculation
  - `src/core/classify.ts` — creature classification against arbitrary package metadata
  - `src/core/score.ts` — haunting score always in [0, 100]
  - `src/core/share.ts` — URL codec round-trips (encode → decode === identity)
  - `src/core/report.ts` — Markdown report contains every package name from input
- Tests live in `src/core/__tests__/` with filename `<module>.test.ts`.
- No snapshot tests for core logic; assert on specific values or invariants.
- Aim for 100 fast-check runs per property (`{ numRuns: 100 }`).
