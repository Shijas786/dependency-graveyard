# Requirements: Dependency Graveyard

## Introduction

Dependency Graveyard is a static web application that parses a `package.json` file and renders its npm dependencies as a haunted graveyard. Each dependency is classified into one of five creature types that encode its health status. Clicking a creature opens an autopsy report with factual health data and a suggested replacement command. A companion MCP server exposes the same classification engine to AI coding agents.

The application requires no backend, no API keys from the user, and no installation. All data is sourced from public, CORS-enabled npm and OSV APIs.

---

## Glossary

| Term | Definition |
|---|---|
| **Packument** | The full npm registry document for a package (`registry.npmjs.org/<name>`), containing all versions and metadata. |
| **Creature** | The visual and semantic representation of a single dependency in the graveyard scene. |
| **Classification** | The process of assigning a creature type (Tombstone, Zombie, Vampire, Ghost, or Lantern) to a package based on its health data. |
| **Autopsy report** | A per-package detail panel showing health facts, CVEs, and a resurrection ritual. |
| **Resurrection ritual** | The recommended replacement package and the exact `npm install` command to adopt it. |
| **Haunting score** | An integer 0–100 representing the overall health of a scanned `package.json`. Higher = more haunted. |
| **Death certificate** | A Markdown document summarising all package health findings, suitable for pasting into a PR or issue. |
| **Fetcher** | A `(url: string, init?: RequestInit) => Promise<Response>` function injected into core modules; never the global `fetch` directly. |
| **PackageFacts** | The raw health data collected for one package from all APIs. |
| **Result\<T, E\>** | A discriminated union `{ ok: true; value: T } \| { ok: false; error: E }` used for all fallible core operations. |
| **Unknown creature** | The state assigned to a package when its health data cannot be fetched due to a network or API error. |
| **Display priority** | The rule for which creature type to show when a package matches multiple conditions: Zombie > Vampire > Tombstone > Ghost > Lantern. |
| **Majors behind** | The number of major version increments between the installed version and the latest published version. |
| **CVE** | A Common Vulnerabilities and Exposures record, here sourced from OSV (`api.osv.dev`). |
| **Mort** | The app mascot: a friendly gravedigger ghost with a lantern. Appears in the header, loading state, empty state, and favicon. |
| **Resurrection ritual (what-if)** | An interactive flow in the autopsy panel where the user performs a fix; the creature animates away and the haunting score updates in a what-if overlay. |
| **Rituals tray** | A persistent tray listing all rituals performed in the current session, with copy-all and undo controls. |
| **Rituals state** | The applied set of resurrection rituals for the current session; pure logic lives in `src/core/rituals.ts`. |

---

## Requirements

### 1. Input Methods

#### 1.1 Paste raw JSON

WHEN a user pastes text into the input area and submits,  
THE system SHALL parse the text as JSON, validate it as a `package.json` (must have a `dependencies` and/or `devDependencies` field), and begin scanning.

IF the pasted text is not valid JSON,  
THE system SHALL display an inline error message describing the parse failure without clearing the pasted text.

IF the pasted text is valid JSON but contains neither `dependencies` nor `devDependencies`,  
THE system SHALL display an inline error explaining that no dependencies were found.

#### 1.2 Upload a file

WHEN a user selects a file via the upload control,  
THE system SHALL read the file contents and proceed identically to requirement 1.1.

IF the selected file is larger than 1 MB,  
THE system SHALL reject it with an error message before reading.

#### 1.3 GitHub repository URL

WHEN a user enters a URL that matches the pattern `https://github.com/<owner>/<repo>` (with or without a trailing path) and submits,  
THE system SHALL attempt to fetch `https://raw.githubusercontent.com/<owner>/<repo>/main/package.json`.

IF that fetch returns 404,  
THE system SHALL retry with branch `master` before reporting failure.

IF both fetches fail,  
THE system SHALL display an error message naming the repository and explaining that `package.json` could not be found.

WHEN the fetch succeeds,  
THE system SHALL proceed identically to requirement 1.1 with the fetched content.

#### 1.4 Sample project picker

WHEN a user selects a project from the curated sample list,  
THE system SHALL load the corresponding `package.json` and begin scanning without additional user action.

THE system SHALL provide at least four sample projects from well-known open-source repositories covering a range of dependency health states. Three of these samples SHALL be bundled directly in `src/data/samples/` so they work in zero-network demo mode.

### 2. Parsing and Validation

#### 2.1 Dependency extraction

WHEN scanning begins,  
THE system SHALL extract all entries from `dependencies` and `devDependencies`, deduplicate by package name (keeping the `dependencies` entry if the same name appears in both), and produce a list of `{ name, versionSpec, isDev }` tuples.

#### 2.2 Version spec handling

IF a version spec is a git URL, `file:` path, or `*`,  
THE system SHALL skip that entry and display a warning badge indicating it was skipped, without aborting the rest of the scan.

IF a version spec is a valid semver range,  
THE system SHALL strip range operators (`^`, `~`, `>=`, etc.) and use the minimum resolved version for classification.

#### 2.3 Package limit

IF the extracted package list exceeds 500 entries,  
THE system SHALL display a warning and scan only the first 500, noting how many were omitted.

### 3. Data Fetching

#### 3.1 Concurrency

WHILE scanning is in progress,  
THE system SHALL fetch data for at most 6 packages concurrently to avoid rate-limit responses from npm APIs.

#### 3.2 Timeout

WHEN fetching any URL,  
THE system SHALL apply a 10-second timeout via `AbortController`. IF the request does not complete within 10 seconds, THE system SHALL treat it as a failed fetch for that package.

#### 3.3 Per-package failure isolation

IF fetching data for one package results in a network error, timeout, or unexpected HTTP status,  
THE system SHALL mark that package as an Unknown creature, display a warning badge on it, and continue scanning all remaining packages without interruption.

#### 3.4 Rate-limit handling

IF any fetch returns HTTP 429 or a 5xx status,  
THE system SHALL surface a per-package warning (not a global error), treat that package as Unknown, and continue scanning.

#### 3.5 OSV batch query

WHEN querying OSV for vulnerabilities,  
THE system SHALL send all packages in a single `querybatch` POST to `https://api.osv.dev/v1/querybatch`.

IF the package list exceeds 100 entries,  
THE system SHALL split into batches of 100 and send multiple `querybatch` requests sequentially.

#### 3.6 Download count

WHEN fetching package health data,  
THE system SHALL retrieve the last-week download count from `https://api.npmjs.org/downloads/point/last-week/<package>` and include it in the PackageFacts.

#### 3.7 Unknown creature state

WHEN a package is marked Unknown due to a failed fetch,  
THE system SHALL render it with a distinct "Unknown" visual state in the graveyard scene, show the error reason in its autopsy panel, and exclude it from the haunting score calculation.

#### 3.8 Streaming results

As each package's data resolves, THE system SHALL stream that creature into the scene immediately without waiting for all packages to finish. Network calls SHALL be limited to 6 concurrent.

### 4. Creature Classification

#### 4.1 Tombstone (Dead)

IF the most recent npm release date for any version of the package is more than 3 years before the current date,  
THE system SHALL classify the package as a Tombstone.

#### 4.2 Zombie (Deprecated)

IF the npm packument contains a non-empty `deprecated` field for the installed version,  
THE system SHALL classify the package as a Zombie and store the deprecation message.

#### 4.3 Vampire (CVE)

IF the OSV API returns one or more vulnerabilities for the installed version of the package,  
THE system SHALL classify the package as a Vampire. The highest severity level among all CVEs (critical > high > medium > low) SHALL determine the Vampire's visual menace.

Severity mapping:
- CVSS score ≥ 9.0 → critical
- CVSS score ≥ 7.0 → high
- CVSS score ≥ 4.0 → medium
- CVSS score < 4.0 → low

IF a vulnerability has no CVSS score,  
THE system SHALL treat its severity as low.

#### 4.4 Ghost (Outdated major)

IF the installed major version is at least 2 behind the latest published major version,  
THE system SHALL classify the package as a Ghost. The number of majors behind SHALL be stored and used to set the Ghost's visual transparency.

#### 4.5 Lantern (Healthy)

IF none of the conditions in 4.1–4.4 apply,  
THE system SHALL classify the package as a Lantern.

#### 4.6 Multi-condition priority

WHEN a package matches more than one classification condition,  
THE system SHALL apply the display priority: Zombie > Vampire > Tombstone > Ghost > Lantern.  
All matched conditions SHALL be stored so the autopsy panel can show every applicable finding.

#### 4.7 Classification totality

THE system SHALL produce exactly one creature type for every scanned package (excluding Unknown packages per requirement 3.7).

### 5. Haunting Score

#### 5.1 Score range

THE system SHALL compute a haunting score as an integer in the closed range [0, 100] for any set of scanned packages.

#### 5.2 Score formula

The score is computed as follows (implemented in `src/core/score.ts`):

1. For each package, compute a **raw threat weight**:
   - Zombie: 10 points
   - Vampire (critical): 10 points
   - Vampire (high): 8 points
   - Vampire (medium): 5 points
   - Vampire (low): 3 points
   - Tombstone: 6 points
   - Ghost: 2 points × (majors behind, capped at 5) = max 10 points
   - Lantern: 0 points
   - Unknown: 0 points (excluded)

2. Compute `rawScore = sum(all threat weights) / (count(non-Unknown packages) × 10) × 100`.

3. Clamp the result to [0, 100] and round to the nearest integer.

IF there are no non-Unknown packages,  
THE system SHALL display a score of 0.

#### 5.3 Score monotonicity

Adding a package with a higher threat weight than any existing package SHALL NOT decrease the haunting score.

### 6. Graveyard Scene

#### 6.1 SVG scene

THE system SHALL render the graveyard as an SVG scene with a dark sky, ground, and creature elements laid out across the scene with rolling ground rows and depth (farther rows appear smaller and dimmer). The scene SHALL handle 150+ dependencies via row wrapping and vertical scroll without overlap.

#### 6.2 Creature rendering

THE system SHALL render each classified package as its corresponding creature SVG, applying the visual properties specified in the haunted design system:
- Tombstone: engraved package name in serif font, "Last seen YYYY", static; cracked variant for packages ≥ 5 years old
- Zombie: zombie hand rising from soil holding the package tag; sickly green, slow horizontal sway animation
- Vampire: coffin with red eyes; size and eye colour driven by CVE severity; idle still, wing-flap on hover/focus
- Ghost: translucent figure with opacity driven by majors-behind count, slow vertical drift animation
- Lantern: warm gold glow with flame-flicker animation
- Unknown: fog-covered grave, muted, with retry button

#### 6.3 Accessibility — scene

THE system SHALL give the SVG scene `role="list"`. Each creature wrapper SHALL carry `role="listitem"`. Each creature SVG element SHALL carry `role="img"` and `aria-label` following the pattern:  
`"<package-name>: <creature-type>, <one-line status summary>"`.

#### 6.4 Interactivity

WHEN a user clicks or activates (Enter/Space) a creature,  
THE system SHALL open the autopsy panel for that package.

Every clickable creature SHALL be reachable and operable by keyboard alone.

A tooltip SHALL appear on hover/focus showing the package name and primary status.

#### 6.5 Reduced motion

WHEN the user's OS preference is `prefers-reduced-motion: reduce`,  
THE system SHALL suppress all creature animations.

#### 6.6 Haunting score display

THE system SHALL display the haunting score as a moon-phase/blood-moon gauge with a verdict label (e.g. "Peaceful meadow", "Restless", "Cursed", "Abandon all hope") and counts per creature kind that double as filter chips.

The score element carries `aria-label="Haunting score: <n> out of 100"`. The colour interpolates between `--dg-score-safe` (0) and `--dg-score-doom` (100).

#### 6.7 Loading ("digging") state

WHILE scanning is in progress,  
THE system SHALL display the Mort mascot in a digging animation, showing the name of the package currently being exhumed and a progress count (e.g. "Exhuming 3 / 24"). The scene SHALL not be interactive during loading.

#### 6.8 Empty state

WHEN no `package.json` has been submitted yet,  
THE system SHALL display the Mort mascot in an idle pose with the empty-state prompt inviting the user to choose an input method.

#### 6.9 Error state

WHEN the entire scan fails (e.g. the package.json could not be parsed),  
THE system SHALL display a prominent error state with a human-readable explanation and an option to try again.

### 7. Autopsy Panel

#### 7.1 Panel contents

WHEN the autopsy panel is open for a package,  
THE system SHALL display:
- Package name and installed version
- Latest available version
- Last publish date (ISO date, human-readable)
- Weekly download count
- Deprecation message (if any)
- All CVEs with: vulnerability ID, summary, severity label, CVSS score, and a link to `osv.dev/vulnerability/<id>`
- Number of major versions behind latest
- Resurrection ritual (see 7.2 and 7.3)
- All matched classification conditions (even non-primary ones)

#### 7.2 Resurrection ritual command

THE system SHALL display a "resurrection ritual" section in the autopsy panel, consisting of:
- The curated replacement package name from `src/core/replacements.ts`, if one exists
- An `npm install <replacement>` command in a monospace code block with a one-click copy button

IF no replacement is curated,  
THE system SHALL display `npm install <package-name>@latest` as the default ritual.

#### 7.3 "Perform the ritual" interaction

FOR creatures that have a known fix (a curated replacement, or a Ghost/Vampire where upgrading to latest resolves the issue),  
THE system SHALL display a "Perform the ritual" button in the autopsy panel.

WHEN the user activates this button:
1. The creature SHALL animate dissolving into light (a lantern rises in its place).
2. That package SHALL be marked as resolved in a what-if overlay — it re-classifies as a Lantern for scoring purposes.
3. The haunting score SHALL animate down to reflect the new what-if state.
4. The ritual SHALL be added to the "Rituals tray".

The what-if state is overlay-only; the original scan data is unchanged.

#### 7.4 Panel accessibility

The autopsy panel SHALL use `role="dialog"` and `aria-labelledby` pointing to the package name heading.  
WHEN the panel opens, focus SHALL move to the first interactive element inside it.  
WHEN the panel closes, focus SHALL return to the creature that triggered it.  
WHILE the panel is open, THE system SHALL trap focus within the panel.

#### 7.5 Panel close

WHEN the user presses Escape or activates the close button,  
THE system SHALL close the autopsy panel.

### 8. Filters and Sort

#### 8.1 Filter by creature type

THE system SHALL provide filter controls to show only packages of a selected creature type (or all types).  
Filter buttons SHALL use `aria-pressed` to indicate their active state.  
Each filter button SHALL show a count of packages of that type.

#### 8.2 Sort

THE system SHALL allow the user to sort packages by:
- Name (alphabetical A→Z, Z→A)
- Threat level (highest first, lowest first) using the display priority order
- Weekly downloads (descending)

#### 8.3 Filter and sort interaction

Filter and sort state SHALL be independent. Applying a filter SHALL not reset the sort order, and vice versa.

#### 8.4 Filter persistence

Filter and sort state SHALL persist when the user switches between the graveyard scene and the table view.

### 9. Accessible Table View

#### 9.1 Data parity

THE system SHALL provide a table view that presents exactly the same packages, classifications, and status data as the graveyard scene.

#### 9.2 Table structure

THE system SHALL render the table view as a semantic `<table>` with column headers: Package, Type, Status, Downloads, Latest Version, Majors Behind.  
Each row SHALL be keyboard-navigable and SHALL allow opening the autopsy panel.

#### 9.3 View toggle

THE system SHALL provide a toggle control to switch between the graveyard scene and the table view without losing filter state, sort state, or scroll position on the other view.

### 10. Keyboard Navigation

#### 10.1 Tab order

All interactive elements (input controls, creature elements, filter buttons, sort controls, view toggle, copy buttons) SHALL be reachable in a logical tab order.

#### 10.2 Creature keyboard activation

WHEN a creature element is focused and the user presses Enter or Space,  
THE system SHALL open the autopsy panel for that creature, identically to a mouse click.

#### 10.3 Focus management

THE system SHALL manage focus across view transitions (panel open/close, view toggle) as specified in requirements 7.4 and 9.3.

### 11. Shareable URL

#### 11.1 Fragment encoding

WHEN the user completes a scan from a GitHub URL input,  
THE system SHALL encode the GitHub URL into the URL fragment so the page can be bookmarked and shared.

WHEN the user completes a scan from a pasted or uploaded `package.json`,  
THE system SHALL encode a hash of the content and the content itself (compressed) into the URL fragment.

#### 11.2 Fragment decoding

WHEN the page loads with a non-empty URL fragment,  
THE system SHALL decode the fragment, restore the input state, and automatically begin scanning.

#### 11.3 Codec round-trip

For any valid input state, encoding and then decoding the URL fragment SHALL recover the original input state without data loss.

### 12. Markdown Death Certificate Export

#### 12.1 Export trigger

WHEN the user activates the "Export death certificate" control,  
THE system SHALL generate a Markdown document and trigger a browser download of `death-certificate.md`.

#### 12.2 Report contents

The generated Markdown SHALL include:
- A header with the scan date and haunting score
- One section per package listing: creature type, all matched conditions, CVEs with severity and links, deprecation message, versions behind, resurrection ritual
- A summary table of all packages

#### 12.3 Completeness

The death certificate SHALL mention every scanned package exactly once, including Unknown packages.

### 13. Ambient Sound (Optional)

#### 13.1 Sound off by default

Sound SHALL be disabled by default. THE system SHALL provide a control to enable ambient sound.

#### 13.2 Sound behaviour

WHEN sound is enabled,  
THE system SHALL synthesise ambient graveyard sound using the Web Audio API — no external audio files. The sound SHALL vary with the haunting score (more haunted = more ominous).

WHEN the user disables sound,  
THE system SHALL immediately stop all audio output.

#### 13.3 No sound without interaction

THE system SHALL NOT start audio playback without an explicit user gesture (browser autoplay policy).

### 14. MCP Server

#### 14.1 `exhume_dependencies` tool

THE MCP server SHALL expose a tool named `exhume_dependencies` that accepts a `package_json` string parameter containing raw `package.json` text.

WHEN called,  
THE tool SHALL parse the manifest, fetch health data for all dependencies (using Node.js `fetch` as the Fetcher), classify each package, compute the haunting score, and return a structured JSON result containing the creature list and score.

IF parsing fails,  
THE tool SHALL return a structured error result.

#### 14.2 `autopsy` tool

THE MCP server SHALL expose a tool named `autopsy` that accepts `name` (package name) and `version` (semver string) parameters.

WHEN called,  
THE tool SHALL fetch full health data for the specified package and version and return a structured JSON autopsy report including all CVEs, deprecation status, publish date, download count, and resurrection ritual.

#### 14.3 MCP server constraints

The MCP server SHALL run as a Node.js stdio process (`mcp/index.ts`) and SHALL import `src/core` modules directly.  
The MCP server SHALL NOT import from `src/ui/`.  
The MCP server SHALL use Node.js `fetch` (18+) as the Fetcher, subject to the same 10-second timeout rule (requirement 3.2).

### 15. Landing Experience

#### 15.1 Hero scene

WHEN the page loads in the empty state,  
THE system SHALL display a full-width night graveyard hero scene built in hand-written SVG/CSS featuring: a moon, drifting fog layers, a silhouetted iron gate, and distant dead trees. No external images are used.

#### 15.2 Pitch line

THE system SHALL display the one-line pitch "Your package.json is a graveyard. See which dependencies are already dead." prominently in the hero.

#### 15.3 Sample projects

THE system SHALL display a row of one-click sample project buttons labelled "Exhume a famous project" below the hero pitch. At least three sample package.json files SHALL be bundled in `src/data/samples/` and work without any network requests.

### 16. Mascot: Mort

#### 16.1 Mort appearance

THE system SHALL include "Mort", a friendly gravedigger ghost with a lantern, as an inline SVG component (`src/ui/components/Mort.tsx`). Mort appears in: the app header, the loading state, the empty state, and the browser favicon.

#### 16.2 Loading animation

WHILE scanning, Mort SHALL play a digging animation showing the name of the package currently being exhumed and a progress count.

#### 16.3 Lantern score reflection

Mort's lantern colour SHALL reflect the current haunting score band (green → amber → red), using `--dg-*` tokens.

### 17. Rituals: What-If Overlay

#### 17.1 Rituals tray

THE system SHALL maintain a "Rituals performed" tray that lists all resurrection rituals applied in the current session. The tray SHALL provide: a "Copy all npm commands" button, a "Download patched package.json" button, and an "Undo" button per ritual.

#### 17.2 What-if score animation

WHEN a ritual is applied, the haunting score SHALL animate from the current value to the new what-if value.

#### 17.3 Undo restores original

WHEN all rituals are undone, the report SHALL exactly match the original scan result.

#### 17.4 Core ritual logic

Applying a ritual to a manifest SHALL be implemented as a pure function in `src/core/rituals.ts`. The property test SHALL assert: applying any ritual never increases the score. Undoing all rituals returns the original report exactly.

### 18. Honest Data Popover

#### 18.1 "How we judge the dead" popover

THE system SHALL provide a small popover (triggered by a button near the score display) explaining the classification thresholds and data sources (npm registry, npm downloads API, OSV.dev).

### 19. Quality and Responsive Layout

#### 19.1 Responsive breakpoints

The UI SHALL be usable at viewport widths from 360 px to 1920 px.

#### 19.2 Keyboard accessibility

All interactive elements SHALL be keyboard-reachable with a visible focus indicator.

#### 19.3 No layout shift

There SHALL be no cumulative layout shift when scan results arrive.

#### 19.4 No console errors

The app SHALL produce no unhandled errors or console warnings in normal operation.
