# Design: Dependency Graveyard

## Overview

Dependency Graveyard is a fully client-side React application. All classification logic lives in `src/core/`, which is framework-free and dependency-injected: it receives a `Fetcher` function rather than calling `fetch` directly. This makes the same core usable from the browser (`src/ui/`), the MCP server (`mcp/`), and tests (injected mock fetchers).

The rendering pipeline is:

```
raw package.json text
  → parse & validate   (src/core/registry.ts, src/core/semver.ts)
  → fetch PackageFacts (src/core/registry.ts, src/core/osv.ts, src/core/downloads.ts)
  → classify           (src/core/classify.ts)
  → score              (src/core/score.ts)
  → render             (src/ui/)
```

---

## Architecture

```mermaid
flowchart TD
    subgraph Inputs
        A1[Paste JSON]
        A2[Upload File]
        A3[GitHub URL]
        A4[Sample Picker]
    end

    subgraph UI["src/ui/"]
        B[useScan hook]
        C[Graveyard scene]
        D[AutopsyModal]
        E[TableView]
        F[FilterBar]
        G[useShare hook]
    end

    subgraph Core["src/core/"]
        H[registry.ts]
        I[osv.ts]
        J[downloads.ts]
        K[github.ts]
        L[semver.ts]
        M[classify.ts]
        N[score.ts]
        O[report.ts]
        P[share.ts]
        Q[replacements.ts]
        R[types.ts]
    end

    subgraph APIs["External APIs"]
        X1[registry.npmjs.org]
        X2[api.npmjs.org]
        X3[api.osv.dev]
        X4[raw.githubusercontent.com]
    end

    subgraph MCP["mcp/"]
        Z1[index.ts]
        Z2[tools/exhume.ts]
        Z3[tools/autopsy.ts]
    end

    A1 & A2 & A3 & A4 --> B
    B --> H & I & J & K
    H --> X1
    J --> X2
    I --> X3
    K --> X4
    H & I & J --> M
    M --> L
    M --> N
    M --> O
    B --> C & E
    C --> D
    G --> P
    Z1 --> Z2 & Z3
    Z2 & Z3 --> H & I & J & M & N
```

---

## Module List and TypeScript Interfaces

### `src/core/types.ts` — All shared types

```typescript
// Injected HTTP client — zero global fetch references in core
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

// Result type for all fallible core operations
export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

// Severity of a CVE, derived from CVSS score
export type CveSeverity = 'critical' | 'high' | 'medium' | 'low';

// A single CVE record from OSV
export interface CveRecord {
  id: string;             // e.g. "GHSA-xxxx-xxxx-xxxx"
  summary: string;
  severity: CveSeverity;
  cvssScore: number | null;
  osvUrl: string;         // "https://osv.dev/vulnerability/<id>"
}

// Raw npm packument fields we care about
export interface PackumentSummary {
  name: string;
  latestVersion: string;
  lastPublishDate: Date;         // from time.modified
  installedVersionDeprecated: string | null; // deprecated field for installed ver
  allVersionDates: Record<string, Date>;     // version → publish date
}

// All health data for one package, collected from all APIs
export interface PackageFacts {
  name: string;
  installedVersion: string;      // stripped from package.json version spec
  latestVersion: string;
  lastPublishDate: Date;
  weeklyDownloads: number | null;
  deprecationMessage: string | null;
  cves: CveRecord[];
  majorsBehind: number;
}

// A package entry extracted from package.json
export interface ManifestEntry {
  name: string;
  versionSpec: string;
  isDev: boolean;
}

// Fully parsed and validated package.json
export interface ParsedManifest {
  entries: ManifestEntry[];
  skipped: Array<{ name: string; reason: string }>;
  truncated: boolean;
  originalCount: number;
}

// The five creature kinds
export type CreatureKind =
  | 'tombstone'
  | 'zombie'
  | 'vampire'
  | 'ghost'
  | 'lantern'
  | 'unknown';

// Classification result for one package
export interface Classification {
  primaryKind: CreatureKind;
  // All conditions matched, ordered by display priority (highest threat first)
  matchedConditions: Array<{
    kind: CreatureKind;
    detail: string; // human-readable reason (e.g. "deprecated: use foo instead")
  }>;
  // Ghost-specific: how many majors behind
  majorsBehind: number;
  // Vampire-specific: highest severity among all CVEs
  topSeverity: CveSeverity | null;
}

// A fully classified package — the unit the UI and MCP work with
export interface Creature {
  name: string;
  installedVersion: string;
  latestVersion: string;
  lastPublishDate: Date | null;
  weeklyDownloads: number | null;
  deprecationMessage: string | null;
  cves: CveRecord[];
  classification: Classification;
  fetchError: string | null; // non-null iff primaryKind === 'unknown'
  isDev: boolean;
}

// The full output of one scan
export interface GraveyardReport {
  creatures: Creature[];
  hauntingScore: number;         // integer [0, 100]
  scannedAt: Date;
  totalPackages: number;
  unknownCount: number;
}

// Error types
export type AppErrorCode =
  | 'PARSE_ERROR'
  | 'NO_DEPENDENCIES'
  | 'FETCH_TIMEOUT'
  | 'FETCH_RATE_LIMITED'
  | 'FETCH_SERVER_ERROR'
  | 'FETCH_NETWORK_ERROR'
  | 'GITHUB_NOT_FOUND'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_VERSION_SPEC';

export interface AppError {
  code: AppErrorCode;
  message: string;
  packageName?: string;
}

// Shareable URL state
export interface ShareState {
  mode: 'github' | 'content';
  githubUrl?: string;
  contentHash?: string;
  compressedContent?: string;
}

// Input to the score calculator
export type ScoreInput = Pick<Creature, 'classification'>[];
```

### `src/core/fetcher.ts`

```typescript
// Wraps any Fetcher with a 10-second AbortController timeout.
// Returns Result<Response, AppError> so callers never see unhandled rejections.
export function withTimeout(
  fetcher: Fetcher,
  timeoutMs = 10_000
): Fetcher
```

### `src/core/registry.ts`

```typescript
// Fetch and parse an npm packument.
export async function fetchPackument(
  name: string,
  fetcher: Fetcher
): Promise<Result<PackumentSummary, AppError>>

// Extract installed version from a versionSpec (strips ^~>=< etc.)
export function resolveInstalledVersion(versionSpec: string): string | null
```

### `src/core/downloads.ts`

```typescript
export async function fetchWeeklyDownloads(
  name: string,
  fetcher: Fetcher
): Promise<Result<number, AppError>>
```

### `src/core/osv.ts`

```typescript
// Batch query — sends up to 100 packages per request.
export async function fetchVulnerabilities(
  packages: Array<{ name: string; version: string }>,
  fetcher: Fetcher
): Promise<Result<Map<string, CveRecord[]>, AppError>>
```

### `src/core/github.ts`

```typescript
// Fetches package.json from a GitHub repo URL, trying main then master.
export async function fetchGithubPackageJson(
  repoUrl: string,
  fetcher: Fetcher
): Promise<Result<string, AppError>>
```

### `src/core/semver.ts`

```typescript
// Returns the number of major versions between installed and latest.
// Returns 0 if installed >= latest or versions are equal.
// Never returns a negative number.
export function majorsBehind(installed: string, latest: string): number

// Returns true if a > b (semver comparison).
export function semverGt(a: string, b: string): boolean

// Strips range operators and returns the base version string.
export function stripRange(versionSpec: string): string | null
```

### `src/core/classify.ts`

```typescript
// Pure function: given PackageFacts, returns a Classification.
// Always returns exactly one primaryKind.
// Applies display priority: Zombie > Vampire > Tombstone > Ghost > Lantern.
export function classifyPackage(facts: PackageFacts): Classification

// Classify all packages from a scan; unknown packages pass through unchanged.
export function classifyAll(
  factsMap: Map<string, Result<PackageFacts, AppError>>
): Creature[]
```

### `src/core/score.ts`

```typescript
// Compute haunting score from a list of creatures.
// Always returns an integer in [0, 100].
export function computeScore(creatures: Creature[]): number
```

### `src/core/replacements.ts`

```typescript
// Returns a curated replacement package name, or null if none is curated.
export function getSuggestedReplacement(packageName: string): string | null
```

### `src/core/report.ts`

```typescript
// Generates a Markdown death certificate string.
// Every creature (including Unknown) appears exactly once.
export function generateDeathCertificate(report: GraveyardReport): string
```

### `src/core/share.ts`

```typescript
// Encode app state to a URL fragment string.
export function encodeShareState(state: ShareState): string

// Decode a URL fragment string back to ShareState.
// Returns null if the fragment is empty or malformed.
export function decodeShareState(fragment: string): ShareState | null
```

### `src/core/rituals.ts`

```typescript
// A single applied resurrection ritual
export interface AppliedRitual {
  packageName: string;
  npmCommand: string;       // e.g. "npm install date-fns"
  patchedVersion: string;   // version applied (e.g. "latest")
}

// Apply a ritual to a list of creatures: re-classifies the target as a Lantern
// Returns a new Creature[] (original unchanged)
export function applyRitual(creatures: Creature[], ritual: AppliedRitual): Creature[]

// Undo all rituals: returns the original creatures
export function undoAllRituals(original: Creature[], _rituals: AppliedRitual[]): Creature[]

// Generate the patched package.json text with rituals applied
export function patchedManifest(originalJson: string, rituals: AppliedRitual[]): string
```

### `src/data/samples/`

Three bundled sample `package.json` files for zero-network demo mode:
- `legacy.json` — 2016-era Express app with deprecated packages (request, moment, node-uuid, left-pad, gulp-util, node-sass, tslint, etc.)
- `midage.json` — Mid-age React app with some ghost/outdated packages
- `modern.json` — Modern healthy app with up-to-date dependencies

---

## Data Flow

### Browser scan flow

1. `useScan` hook receives a raw `package.json` string (from any input method).
2. It calls `parseManifest()` → `ParsedManifest`.
3. For each entry (up to 6 concurrent), it calls `fetchPackument`, `fetchWeeklyDownloads`, then collects OSV results from the already-issued `fetchVulnerabilities` batch.
4. `classifyAll()` maps `PackageFacts → Creature[]`.
5. `computeScore()` produces the haunting score.
6. `useScan` returns `{ status, creatures, score, errors }` to the UI.
7. `useShare` serialises the input state to `window.location.hash`.

### MCP flow

1. The `exhume_dependencies` tool calls the same `parseManifest` → `fetchPackument` → … → `classifyAll` → `computeScore` pipeline with Node.js `fetch` as the Fetcher.
2. The `autopsy` tool calls `fetchPackument`, `fetchWeeklyDownloads`, and `fetchVulnerabilities` for a single package and returns the structured result.

---

## Error Handling

All `src/core` functions return `Result<T, AppError>`. They never throw. The `useScan` hook collects per-package errors and surfaces them as warning badges in the UI without aborting the scan. A scan-level error (failed parse, all packages unknown) transitions the UI to the error state (Requirement 6.9).

Error propagation rules:
- `FETCH_TIMEOUT`, `FETCH_RATE_LIMITED`, `FETCH_SERVER_ERROR`, `FETCH_NETWORK_ERROR` → mark package as Unknown; display warning badge.
- `PARSE_ERROR`, `NO_DEPENDENCIES` → abort scan; show error state.
- `UNSUPPORTED_VERSION_SPEC` → skip that entry; show skip warning badge.
- `GITHUB_NOT_FOUND` → abort GitHub fetch; show error state.
- `FILE_TOO_LARGE` → reject upload; show inline error.

---

## Score Formula (Precise)

Implemented in `src/core/score.ts`:

```
threatWeight(creature):
  Zombie                 → 10
  Vampire (critical)     → 10
  Vampire (high)         → 8
  Vampire (medium)       → 5
  Vampire (low)          → 3
  Tombstone              → 6
  Ghost                  → min(majorsBehind, 5) × 2   // range [2, 10]
  Lantern                → 0
  Unknown                → 0  (excluded from denominator)

nonUnknownCount = count of creatures where primaryKind ≠ 'unknown'

IF nonUnknownCount == 0:
  score = 0
ELSE:
  rawScore = sum(threatWeight(c) for c in creatures where c.primaryKind ≠ 'unknown')
             / (nonUnknownCount × 10)
             × 100
  score = clamp(round(rawScore), 0, 100)
```

Maximum possible raw weight per package is 10 (Zombie or critical Vampire or Ghost 5+ majors behind). Therefore the maximum normalized score is exactly 100 (all packages are maximally haunted). The minimum is 0 (all Lanterns or no non-Unknown packages).

---

## Correctness Properties

These properties are the basis for fast-check property-based tests in `src/core/__tests__/`.

**P1 — Classification is total**  
For any `PackageFacts` value, `classifyPackage(facts).primaryKind` is always one of `'tombstone' | 'zombie' | 'vampire' | 'ghost' | 'lantern'`.  
_Validates: Requirement 4.7_

**P2 — Classification is deterministic**  
For any `PackageFacts` value, calling `classifyPackage` twice with the same input returns the same `primaryKind`.  
_Validates: Requirement 4.7_

**P3 — Display priority holds**  
For any `PackageFacts` where the `deprecated` field is set, `classifyPackage(facts).primaryKind === 'zombie'` (Zombie wins priority over all others).  
For any `PackageFacts` where there are CVEs but no deprecation, `classifyPackage(facts).primaryKind === 'vampire'`.  
_Validates: Requirement 4.6_

**P4 — Score is bounded**  
For any non-empty array of `Creature[]`, `computeScore(creatures)` is an integer in [0, 100].  
_Validates: Requirement 5.1_

**P5 — Score is monotonic (weakly)**  
For any `Creature[]` array `cs` and any additional creature `c` with `threatWeight(c) > 0`, `computeScore([...cs, c]) >= computeScore(cs)`.  
_Validates: Requirement 5.3_

**P6 — Score empty-safe**  
`computeScore([])` returns 0.  
`computeScore` called with only Unknown creatures returns 0.  
_Validates: Requirement 5.2_

**P7 — majorsBehind is non-negative**  
For any two valid semver strings `installed` and `latest`, `majorsBehind(installed, latest) >= 0`.  
_Validates: Requirement 4.4_

**P8 — majorsBehind is zero for equal or newer versions**  
For any valid semver string `v`, `majorsBehind(v, v) === 0`.  
For any `installed` where `semverGt(installed, latest)`, `majorsBehind(installed, latest) === 0`.  
_Validates: Requirement 4.4_

**P9 — Share codec round-trips**  
For any valid `ShareState`, `decodeShareState(encodeShareState(state))` deeply equals `state`.  
_Validates: Requirement 11.3_

**P10 — Death certificate completeness**  
For any `GraveyardReport` with `n` creatures, the generated Markdown contains each creature's `name` exactly once.  
_Validates: Requirement 12.3_

**P11 — Per-package fetch failure does not change other classifications**  
Given a successful scan result `report1` for packages `[A, B]`, and `report2` for packages `[A, B]` where package `B` fails with a fetch error (becoming Unknown), `report2.creatures.find(c => c.name === 'A').classification` deeply equals the same classification in `report1`.  
_Validates: Requirement 3.3_

**P12 — Tombstone threshold is exactly 3 years**  
For any `PackageFacts` where `lastPublishDate` is exactly 3 years ago (to the day), the package IS classified as a Tombstone. For any date one day less than 3 years ago, it is NOT classified as a Tombstone (unless another condition applies).  
_Validates: Requirement 4.1_

**P13 — Ghost threshold is exactly 2 majors behind**  
For any `PackageFacts` with `majorsBehind === 1`, the package is NOT a Ghost (unless a higher-priority condition applies). For `majorsBehind === 2`, it IS a Ghost (if no higher-priority condition applies).  
_Validates: Requirement 4.4_

---

## Testing Strategy

### Unit tests (every core module)

Each `src/core/*.ts` module has a corresponding `src/core/__tests__/<module>.test.ts`. Unit tests cover:
- Happy path with realistic npm API fixtures
- Edge cases: empty CVE list, no `deprecated` field, pre-release versions, `0.x` versions, single-digit major versions
- Error cases: network timeout, 429 response, malformed JSON from API

### Property-based tests (fast-check)

Properties P1–P13 above map directly to fast-check tests. Each runs with `{ numRuns: 100 }`. Arbitraries needed:
- `fc.record({ name: fc.string(), deprecated: fc.option(fc.string()), ... })` for PackageFacts
- `fc.tuple(fc.nat(20).map(String), fc.nat(20).map(String))` for semver major pairs
- Arbitrary `Creature[]` arrays for score properties
- Arbitrary `ShareState` for the codec round-trip

### No snapshot tests in `src/core/`

All assertions use specific values or invariants. Snapshot tests are forbidden in `src/core/__tests__/`.

---

## Spec Corrections

Corrections discovered during implementation via fast-check counterexamples. The design.md formula is updated; `design.md` is the authoritative source of truth.

### Correction 1 — Tombstone threshold: use calendar-year arithmetic, not 365.25 × ms

**Property affected:** P12 (Tombstone threshold is exactly 3 years)

**Original design.md formula:** Tombstone if `ageMs >= 3 * 365.25 * 24 * 60 * 60 * 1000`

**Fast-check counterexample:** `now = new Date("2027-03-01T00:00:00.000Z")`, `lastPublishDate = new Date("2024-03-01T00:00:00.000Z")` (exactly 3 calendar years before now). The ms-based formula gives `ageMs = 1095 * 86400000` (1095 days, no leap-year Feb in that range), while `3 * 365.25 days = 1095.75 days`. Since 1095 < 1095.75, the formula incorrectly classified the package as *not* a Tombstone.

**Root cause:** `365.25` overestimates an average year by 0.25 days. For dates that fall across non-leap-year spans the actual elapsed days can be less than `3 × 365.25`.

**Fix applied in `src/core/classify.ts`:** Replace the ms comparison with calendar arithmetic:
```typescript
const threshold = new Date(now);
threshold.setFullYear(threshold.getFullYear() - 3);
const isTombstone = lastPublishDate <= threshold;
```
This matches the product requirement "≥ 3 years from today" at day granularity, regardless of leap years.

---

### Correction 2 — P5 (Score monotonicity) property scope was too broad

**Property affected:** P5 (Score is monotonic)

**Original design.md statement:** "Adding a package with a higher threat weight than any existing package SHALL NOT decrease the haunting score."

**Fast-check counterexample:** `creatures = [tombstone (weight=6)]`, `extra = ghost(majorsBehind=2, weight=4)`. Score before: `6/10×100 = 60`. Score after: `(6+4)/(2×10)×100 = 50`. Adding a *positive-weight* creature (4 > 0) decreased the score from 60 to 50.

**Root cause:** The score formula is a *normalized average*, not a sum. Adding any lower-weight creature pulls the average down. The monotonicity guarantee only holds when the new creature's weight is strictly greater than all existing creatures' weights (so the average can only rise).

**Fix applied in `src/core/__tests__/score.test.ts`:** The test now only adds creatures with weight 10 (zombie or critical vampire) to an array of creatures with weight ≤ 6. The property wording in `design.md` requirement 5.3 is correct as written ("higher threat weight than any existing package") — the test was interpreting "positive weight" as sufficient, which it is not. No change to the implementation was needed; only the test scope was tightened.
