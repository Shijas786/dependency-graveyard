# 🪦 Dependency Graveyard

<div align="center">

```
      .
     /|\
    / | \
   /  |  \
  /   |   \
 / MORT ☠️  \
/____________\
|            |
|  RIP your  |
| deps 2026  |
|____________|
```

**Your package.json is a graveyard. See which dependencies are already dead.**

[![Live Demo](https://img.shields.io/badge/demo-live-brightgreen?style=flat-square)](https://shijas786.github.io/dependency-graveyard/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Built with Kiro](https://img.shields.io/badge/built%20with-Kiro-7a5af8?style=flat-square)](https://kiro.dev)

[**Live Demo →**](https://shijas786.github.io/dependency-graveyard/)

</div>

---

## Screenshots

<div align="center">

![Hero — haunted graveyard landing scene](docs/screenshots/hero.png)

*The landing scene: a haunted graveyard rendered from your package.json.*

![Graveyard scene with classified creatures](docs/screenshots/graveyard.png)

*Each dependency becomes a creature. Zombie = deprecated. Vampire = CVEs. Tombstone = dead. Ghost = outdated.*

</div>

---

## What it does

Dependency Graveyard parses any `package.json` and renders its npm dependencies as a haunted graveyard. Each package becomes a **creature** whose shape, color, and animation encode its health status. Click any creature to open an **autopsy report** with live data from npm, OSV, and GitHub — plus a one-command resurrection ritual.

No backend. No API keys. No installation. Just paste and scan.

---

## Features

- **Creature taxonomy** — five creature types, each encoding a different failure mode
- **Live data** — npm registry, OSV vulnerability database, npm download stats
- **Autopsy modal** — CVE table, deprecation message, versions behind, weekly downloads
- **Resurrection rituals** — curated replacement packages + exact `npm install` command
- **Haunting score** — single integer (0–100) summarising overall dependency health
- **What-if overlay** — perform rituals and watch the score drop in real-time
- **Shareable URL** — encode scan state into a URL fragment for one-click sharing
- **Death certificate** — export a Markdown report suitable for PR descriptions
- **Four input methods** — paste JSON, upload file, GitHub repo URL, or choose a sample
- **Accessible** — full keyboard navigation, ARIA labels, table view alternative to SVG scene
- **MCP server** — exposes the classification engine to AI coding agents (Kiro, Claude, etc.)

---

## Creature Taxonomy

| Creature | Condition | What it means |
|---|---|---|
| 🧟 **Zombie** | `deprecated` field set on the npm packument | The package author abandoned it and said so |
| 🧛 **Vampire** | Pinned version has ≥ 1 CVE in OSV | Your installed version has known security vulnerabilities |
| 🪦 **Tombstone** | No npm release for ≥ 3 years | The package is unmaintained and gathering dust |
| 👻 **Ghost** | Installed major version is ≥ 2 behind latest | Haunting you from two or more major versions ago |
| 🏮 **Lantern** | None of the above | Alive and well |

A package can match multiple conditions. Display priority (highest threat first): **Zombie > Vampire > Tombstone > Ghost > Lantern**.

---

## How it works

Dependency Graveyard calls three public, CORS-enabled APIs — no backend required.

| Data source | Used for |
|---|---|
| **npm Registry** (`registry.npmjs.org`) | Latest version, last publish date, deprecation status |
| **npm Downloads API** (`api.npmjs.org`) | Weekly download count per package |
| **OSV.dev** (`api.osv.dev`) | CVEs and severity scores for installed versions |

All requests run in the browser with a 10-second timeout per call. Rate-limit and server errors are surfaced as per-package warnings rather than failing the whole scan.

---

## Haunting Score (0–100)

The haunting score is an integer summary of overall graveyard health. Higher = more haunted.

```
score = clamp(round(
  Σ threatWeight(creature) / (nonUnknownCount × 10) × 100
), 0, 100)
```

| Creature | Threat weight |
|---|---|
| 🧟 Zombie | 10 |
| 🧛 Vampire (critical CVE) | 10 |
| 🧛 Vampire (high CVE) | 8 |
| 🧛 Vampire (medium CVE) | 5 |
| 🧛 Vampire (low CVE) | 3 |
| 🪦 Tombstone | 6 |
| 👻 Ghost | 2 × min(majorsBehind, 5) |
| 🏮 Lantern | 0 |

Unknown packages (failed fetches) are excluded from the denominator.

---

## How Kiro was used

Dependency Graveyard was built entirely with [Kiro](https://kiro.dev) using its spec-driven development workflow.

### Steering docs

Four steering documents defined the product as law before a single line of code was written:

- **`product.md`** — creature taxonomy, thresholds, features, autopsy report fields
- **`tech.md`** — stack, API shapes, error handling rules, testing rules
- **`structure.md`** — directory layout, module boundaries, naming conventions
- **`haunted-design-system.md`** — CSS tokens, motion rules, accessibility requirements

The `haunted-design-system.md` doc was auto-included for every `src/ui/**` file via Kiro's `fileMatch` inclusion rule, so design system constraints were always in context when writing UI code.

### Spec-driven development

The full spec lives in `.kiro/specs/dependency-graveyard/`:

- **`requirements.md`** — user stories and acceptance criteria
- **`design.md`** — architecture decisions, data flow, component tree
- **`tasks.md`** — 21 atomic tasks with sub-tasks, each building on the last

Tasks were implemented in strict order. No task was marked done until `npm run typecheck` and `npm run test` both passed.

### Custom agents

Two custom agents were configured in `.kiro/agents/`:

- **Gravedigger** (`gravedigger.json`) — the implementer agent. Writes production-quality code that satisfies spec tasks, enforces module boundaries, and runs verification after every file.
- **Coroner** (`coroner.json`) — the reviewer agent. Audits completed tasks against the spec, checks for ARIA labels on SVGs, hardcoded hex values, and boundary violations.

### Hooks

A `typecheck-on-write` hook runs `npm run typecheck --silent` automatically after every file write. Type errors were caught immediately rather than accumulating.

### Property-based testing with fast-check

Five core modules have [fast-check](https://fast-check.dev/) property-based tests with 100 runs each:

| Module | Property tested |
|---|---|
| `semver.ts` | Version comparison is transitive; `majorsBehind` is always ≥ 0 |
| `classify.ts` | Classification is deterministic; Zombie always wins priority |
| `score.ts` | Score is always in [0, 100] for any creature list |
| `share.ts` | URL codec round-trips: `decode(encode(x)) === x` |
| `report.ts` | Death certificate contains every package name from input |

### MCP server

The `mcp/` directory is a companion Node.js stdio server that exposes the same classification engine to AI coding agents. Any MCP-compatible client (Kiro, Claude Desktop, etc.) can call `exhume_dependencies` and `autopsy` to audit dependencies programmatically without opening a browser.

---

## Tech stack

| Layer | Technology |
|---|---|
| Bundler | Vite 6 |
| UI | React 18 + TypeScript strict |
| Styling | Plain CSS with custom properties (`--dg-*` tokens) |
| Scene | Hand-written SVG + CSS animations |
| Tests | Vitest + fast-check |
| Deploy | GitHub Pages via GitHub Actions |
| MCP server | Node.js 18+ stdio |

---

## Local development

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:5173)
npm run dev

# Type-check
npm run typecheck

# Run tests
npm run test

# Production build
npm run build

# Preview production build locally
npm run preview
```

### MCP server setup

The MCP server runs as a Node.js stdio process. To wire it into Kiro (or any MCP-compatible client), add it to your MCP configuration:

```json
{
  "mcpServers": {
    "dependency-graveyard": {
      "command": "node",
      "args": ["--experimental-vm-modules", "--input-type=module"],
      "stdin": "node /path/to/dependency-graveyard/mcp/index.ts"
    }
  }
}
```

For Kiro specifically, add to `.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "dependency-graveyard": {
      "command": "npx",
      "args": ["tsx", "mcp/index.ts"],
      "cwd": "/path/to/dependency-graveyard"
    }
  }
}
```

Then use the tools in any Kiro conversation:

```
Scan my package.json for dependency health issues.
```

The `exhume_dependencies` tool will classify every package and return a haunting score. The `autopsy` tool returns a detailed report for a single package.

---

## License

MIT © 2026 Shijas. See [LICENSE](LICENSE).
