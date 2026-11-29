---
inclusion: fileMatch
fileMatchPattern: "src/ui/**"
---

# Haunted Design System

## Core Rule
Every spooky visual element must encode a data dimension. Decoration for its own sake is a bug.

---

## Color Tokens

Define all values in `src/ui/styles/tokens.css` as `--dg-*` custom properties.

```css
/* Background & sky */
--dg-sky-deep:       #0a0a1a;   /* Scene background */
--dg-sky-horizon:    #1a0a2e;   /* Gradient horizon */
--dg-ground:         #0d1a0d;   /* Grass/earth */
--dg-ground-mound:   #1a2e0d;   /* Grave mound highlight */

/* Creature palette — each maps to a health status */
--dg-tombstone:      #8a8a9a;   /* Dead: cold grey */
--dg-tombstone-text: #c8c8d8;   /* Engraving contrast */
--dg-zombie:         #4a7a3a;   /* Deprecated: sickly green */
--dg-zombie-glow:    #7aaa5a40; /* Zombie aura (translucent) */
--dg-vampire-crit:   #cc1a1a;   /* Critical CVE: blood red */
--dg-vampire-high:   #e05a1a;   /* High CVE: dark orange */
--dg-vampire-med:    #c8781a;   /* Medium CVE: amber */
--dg-vampire-low:    #8a6a1a;   /* Low CVE: muted gold */
--dg-ghost:          #c8d8f080; /* Behind: translucent blue-white */
--dg-ghost-trail:    #a0b8e040; /* Ghost motion trail */
--dg-lantern:        #f0c040;   /* Healthy: warm lantern gold */
--dg-lantern-glow:   #f0c04033; /* Lantern halo */

/* UI chrome */
--dg-surface:        #12121f;   /* Modal / panel background */
--dg-surface-raised: #1c1c30;   /* Cards, raised elements */
--dg-border:         #2a2a4a;   /* Subtle borders */
--dg-text-primary:   #e8e8f8;   /* Body text — AA on --dg-surface */
--dg-text-muted:     #9090b0;   /* Secondary text — AA on --dg-surface */
--dg-accent:         #7a5af8;   /* Interactive focus, links */
--dg-accent-hover:   #9b7fff;   /* Hover state */
--dg-danger:         #cc1a1a;   /* Errors, critical alerts */
--dg-success:        #2a7a3a;   /* Healthy indicator */

/* Score gradient — interpolate by haunting score 0→100 */
--dg-score-safe:     #2a7a3a;   /* 0 */
--dg-score-warn:     #c8781a;   /* 50 */
--dg-score-doom:     #cc1a1a;   /* 100 */
```

Minimum contrast: 4.5:1 for body text, 3:1 for large text and UI components (WCAG AA).
Verify new color pairs with a contrast checker before committing.

---

## Typography

```css
--dg-font-ui:     'system-ui', sans-serif;      /* All UI chrome */
--dg-font-grave:  'Georgia', 'Times New Roman', serif; /* Tombstone engravings only */
--dg-font-mono:   'ui-monospace', 'Cascadia Code', monospace; /* Code, npm commands */

--dg-text-xs:   0.75rem;   /* 12px — badges, labels */
--dg-text-sm:   0.875rem;  /* 14px — secondary content */
--dg-text-base: 1rem;      /* 16px — body */
--dg-text-lg:   1.25rem;   /* 20px — section heads */
--dg-text-xl:   1.5rem;    /* 24px — modal title */
--dg-text-2xl:  2rem;      /* 32px — score display */
```

Tombstone engravings use `--dg-font-grave` to reinforce the dead-package metaphor.
All other UI text uses `--dg-font-ui`.

---

## Motion Rules

```css
--dg-duration-fast:   150ms;
--dg-duration-base:   300ms;
--dg-duration-slow:   600ms;
--dg-duration-crawl: 3000ms;  /* Zombie shuffle, ghost drift */
--dg-easing-spook:   cubic-bezier(0.4, 0, 0.2, 1);
```

**Every animation must check `prefers-reduced-motion`:**
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

Animation rules by creature:
- **Zombie**: slow horizontal sway (`crawl` duration), `ease-in-out` loop
- **Vampire**: idle stillness; on hover/focus, rapid wing-flap (`fast` duration)
- **Ghost**: slow vertical drift + opacity pulse (`slow` duration)
- **Tombstone**: no animation (it's dead)
- **Lantern**: gentle flame flicker (`base` duration), warm glow pulse

---

## Accessibility Rules

1. Every SVG creature element carries `role="img"` and `aria-label` with the pattern:  
   `"<package-name>: <creature-type>, <one-line status summary>"`.  
   Example: `"moment: Ghost, 3 major versions behind latest (v2 installed, v5 latest)"`.

2. The graveyard scene (`<svg>`) carries `role="list"`; each creature wrapper carries `role="listitem"`.

3. Every interactive creature (clickable to open autopsy) is a `<button>` or carries `tabIndex={0}` with `onKeyDown` handling `Enter` and `Space`.

4. The autopsy modal traps focus while open (`focus-trap` pattern), returns focus to the triggering creature on close, and is announced via `role="dialog"` + `aria-labelledby`.

5. The table view (`TableView`) is a complete alternative to the SVG scene: same packages, same status, same autopsy data, navigable with keyboard alone. Toggling between views must not lose scroll position or filter state.

6. Filter buttons in `FilterBar` use `aria-pressed` to indicate active state.

7. The haunting score element carries `aria-label="Haunting score: <n> out of 100"`.

8. Color is never the sole indicator of status — each creature type also differs in shape, label, and (optionally) texture pattern.

---

## Component Checklist (apply before marking any `src/ui/` component done)

- [ ] Uses only `--dg-*` tokens; no hardcoded hex values
- [ ] All interactive elements reachable and operable by keyboard
- [ ] Every SVG/icon has an accessible label or is explicitly `aria-hidden`
- [ ] Animation respects `prefers-reduced-motion`
- [ ] Any new color pair verified at ≥ 4.5:1 contrast
- [ ] Spooky visual encodes a real data value (not pure decoration)
