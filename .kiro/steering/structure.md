# Structure: Dependency Graveyard

## Directory Layout

```
dependency-graveyard/
├── .kiro/
│   ├── agents/
│   │   ├── gravedigger.json      # Implementer agent
│   │   └── coroner.json          # Reviewer agent
│   ├── hooks/                    # Workspace-level hooks (if any)
│   └── steering/
│       ├── product.md
│       ├── tech.md
│       ├── structure.md
│       └── haunted-design-system.md
├── mcp/
│   ├── index.ts                  # MCP stdio entry point
│   ├── tools/
│   │   ├── exhume.ts             # exhume_dependencies tool
│   │   └── autopsy.ts            # autopsy tool
│   └── package.json              # { "type": "module" }, no bundler needed
├── public/
│   └── favicon.svg
├── src/
│   ├── core/                     # Framework-free pure TypeScript
│   │   ├── __tests__/
│   │   │   ├── semver.test.ts
│   │   │   ├── classify.test.ts
│   │   │   ├── score.test.ts
│   │   │   ├── share.test.ts
│   │   │   └── report.test.ts
│   │   ├── types.ts              # All shared types and the Result<T,E> type
│   │   ├── fetcher.ts            # Fetcher type alias + timeout wrapper
│   │   ├── registry.ts           # npmjs.org packument fetch + parse
│   │   ├── downloads.ts          # api.npmjs.org downloads fetch
│   │   ├── osv.ts                # OSV querybatch + vuln detail fetch
│   │   ├── github.ts             # raw.githubusercontent.com fetch
│   │   ├── semver.ts             # Version comparison, majors-behind calc
│   │   ├── classify.ts           # Creature classification logic
│   │   ├── score.ts              # Haunting score (0–100)
│   │   ├── replacements.ts       # Curated replacement map
│   │   ├── report.ts             # Markdown death certificate generator
│   │   └── share.ts              # URL fragment encode/decode
│   ├── ui/
│   │   ├── components/
│   │   │   ├── App.tsx
│   │   │   ├── InputPanel/
│   │   │   │   ├── InputPanel.tsx
│   │   │   │   └── InputPanel.css
│   │   │   ├── Graveyard/
│   │   │   │   ├── Graveyard.tsx       # SVG scene root
│   │   │   │   ├── Graveyard.css
│   │   │   │   ├── creatures/
│   │   │   │   │   ├── Tombstone.tsx
│   │   │   │   │   ├── Zombie.tsx
│   │   │   │   │   ├── Vampire.tsx
│   │   │   │   │   ├── Ghost.tsx
│   │   │   │   │   └── Lantern.tsx
│   │   │   │   └── ScoreDisplay.tsx
│   │   │   ├── AutopsyModal/
│   │   │   │   ├── AutopsyModal.tsx
│   │   │   │   └── AutopsyModal.css
│   │   │   ├── FilterBar/
│   │   │   │   ├── FilterBar.tsx
│   │   │   │   └── FilterBar.css
│   │   │   └── TableView/
│   │   │       ├── TableView.tsx       # Accessible table, same data as SVG scene
│   │   │       └── TableView.css
│   │   ├── hooks/
│   │   │   ├── useScan.ts            # Orchestrates all core fetches
│   │   │   ├── useShare.ts           # URL fragment sync
│   │   │   └── useReducedMotion.ts
│   │   ├── styles/
│   │   │   ├── tokens.css            # All CSS custom properties
│   │   │   └── global.css
│   │   └── main.tsx
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── vitest.config.ts
├── .github/
│   └── workflows/
│       └── deploy.yml
├── LICENSE
└── package.json
```

---

## Module Boundaries

| Module | May import | Must not import |
|---|---|---|
| `src/core/*` | Other `src/core/*` modules | React, DOM types, `fetch` global, CSS |
| `src/ui/**` | `src/core/*`, React, CSS | `mcp/` |
| `mcp/**` | `src/core/*`, Node built-ins | React, `src/ui/` |

---

## Naming Conventions

- **Files**: `camelCase.ts` for modules, `PascalCase.tsx` for React components.
- **Types**: PascalCase interfaces and type aliases; exported from `src/core/types.ts`.
- **Creature type discriminant**: `kind` field, values `'tombstone' | 'zombie' | 'vampire' | 'ghost' | 'lantern'`.
- **CSS classes**: kebab-case; component-scoped via filename prefix (e.g. `.graveyard-scene`, `.autopsy-modal`).
- **CSS custom properties**: `--dg-` prefix (Dependency Graveyard), defined in `tokens.css`.
- **Test files**: `<module>.test.ts`, co-located in `src/core/__tests__/`.
- **Constants**: `SCREAMING_SNAKE_CASE` for magic numbers (e.g. `DEAD_THRESHOLD_YEARS = 3`).
