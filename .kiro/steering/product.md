# Product: Dependency Graveyard

## What
A static web app that parses a `package.json` and renders its npm dependencies as a haunted graveyard. Each package becomes a creature whose type encodes its health status. Clicking a creature opens an autopsy report with facts and a resurrection ritual (drop-in replacement command).

A companion MCP server (`mcp/`) exposes the same classification engine to AI coding agents.

## Why
Developers ignore dependency rot until it causes a production incident. The graveyard makes health problems visceral and immediately scannable. The spooky metaphor is not decoration — every visual choice encodes a data dimension.

## Who
Individual developers and open-source maintainers who want a quick, shareable audit without installing anything.

---

## Creature Taxonomy (exact thresholds)

| Creature | Condition | Visual signal |
|---|---|---|
| **Tombstone** (Dead) | No npm release for ≥ 3 years from today | Engraved name, "Last seen YYYY", epitaph quote |
| **Zombie** | `deprecated` field set on the npm packument | Shuffling, tattered; deprecation message shown |
| **Vampire** | Pinned version has ≥ 1 CVE in OSV | Severity (critical/high/medium/low) drives size and menace |
| **Ghost** | Installed major version is ≥ 2 behind latest | Transparency encodes how many majors behind |
| **Lantern** (Alive) | None of the above | Warm glow; healthy |

A single package can match multiple conditions; display priority (highest threat first): Zombie > Vampire > Tombstone > Ghost > Lantern.

---

## Autopsy Report (per creature)
- Last publish date, weekly downloads
- Deprecation message (if any)
- CVEs with severity, CVSS score, and osv.dev links
- Versions behind latest
- "Resurrection ritual": curated replacement package + exact `npm install` command (copyable)

## Haunting Score
Integer 0–100. Higher = more haunted. Formula lives in `src/core/score.ts`.  
Rough intent: Zombies and critical Vampires weigh most; healthy packages reduce the score.

## Input Methods
1. Paste raw `package.json` text
2. Upload a `package.json` file
3. Enter a public GitHub repo URL (fetches via `raw.githubusercontent.com`)
4. Pick a famous sample project from a curated list

## Shareable URL
App state (input source + package.json content hash or repo URL) encodes to a URL fragment so results can be linked.

## Export
"Death certificate" Markdown report suitable for pasting into a PR description or GitHub issue.

---

## Non-Goals
- No backend, no server, no API keys required by the user
- No support for `yarn.lock`, `pnpm-lock.yaml`, or non-npm registries
- No package installation or running arbitrary code from dependencies
- No authentication flows
- No persistence beyond the URL fragment
- No paid data sources
