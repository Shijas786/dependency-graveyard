// src/ui/components/Graveyard/ScoreDisplay.tsx
// Moon-phase / blood-moon gauge with verdict label and creature-kind filter chips.

import type { Creature, CreatureKind } from '../../../core/types.ts';

interface ScoreDisplayProps {
  score: number;
  creatures: Creature[];
  activeFilter: CreatureKind | 'all';
  onFilterChange: (kind: CreatureKind | 'all') => void;
  onInfoClick: () => void;
}

/** Verdict label per score band */
function verdict(score: number): string {
  if (score <= 10) return 'Peaceful meadow';
  if (score <= 30) return 'Stirring';
  if (score <= 50) return 'Restless';
  if (score <= 70) return 'Cursed';
  if (score <= 90) return 'Haunted';
  return 'Abandon all hope';
}

/** Interpolate between two hex colours by t ∈ [0,1] */
function interpolateColor(t: number): string {
  // safe=#2a7a3a warn=#c8781a doom=#cc1a1a
  if (t <= 0.5) {
    // safe → warn
    const u = t * 2;
    const r = Math.round(0x2a + u * (0xc8 - 0x2a));
    const g = Math.round(0x7a + u * (0x78 - 0x7a));
    const b = Math.round(0x3a + u * (0x1a - 0x3a));
    return `rgb(${r},${g},${b})`;
  } else {
    // warn → doom
    const u = (t - 0.5) * 2;
    const r = Math.round(0xc8 + u * (0xcc - 0xc8));
    const g = Math.round(0x78 + u * (0x1a - 0x78));
    const b = Math.round(0x1a + u * (0x1a - 0x1a));
    return `rgb(${r},${g},${b})`;
  }
}

const KIND_ORDER: Array<CreatureKind | 'all'> = ['all', 'zombie', 'vampire', 'tombstone', 'ghost', 'lantern', 'unknown'];

const KIND_LABELS: Record<string, string> = {
  all: '☠ All',
  zombie: '🧟 Zombie',
  vampire: '🧛 Vampire',
  tombstone: '🪦 Tombstone',
  ghost: '👻 Ghost',
  lantern: '🏮 Lantern',
  unknown: '❓ Unknown',
};

export function ScoreDisplay({
  score,
  creatures,
  activeFilter,
  onFilterChange,
  onInfoClick,
}: ScoreDisplayProps) {
  const t = score / 100;
  const color = interpolateColor(t);

  // Count per kind
  const counts: Record<string, number> = { all: creatures.length };
  for (const c of creatures) {
    const k = c.classification.primaryKind;
    counts[k] = (counts[k] ?? 0) + 1;
  }

  // Moon phase SVG: full circle that "bleeds" to red as score increases
  const moonSize = 72;
  const cx = moonSize / 2;
  const cy = moonSize / 2;
  const r = moonSize / 2 - 4;
  // Phase: shadow arc covers left side based on score
  const shadowArc = Math.round((1 - t) * 100) / 100;
  // Shadow x offset drives the crescent
  const shadowX = cx - r * shadowArc;

  return (
    <div className="score-display" aria-label={`Haunting score: ${score} out of 100`}>
      {/* Moon gauge */}
      <div className="score-moon-wrap">
        <svg
          width={moonSize}
          height={moonSize}
          viewBox={`0 0 ${moonSize} ${moonSize}`}
          aria-hidden="true"
        >
          {/* Background circle */}
          <circle cx={cx} cy={cy} r={r} fill="var(--dg-sky-horizon)" />
          {/* Lit portion */}
          <circle cx={cx} cy={cy} r={r} fill={color} opacity={0.9} />
          {/* Shadow crescent overlay */}
          <ellipse
            cx={shadowX}
            cy={cy}
            rx={r * shadowArc + r * 0.05}
            ry={r}
            fill="var(--dg-sky-deep)"
            opacity={score < 95 ? 0.85 : 0}
          />
          {/* Score number */}
          <text
            x={cx}
            y={cy + 6}
            textAnchor="middle"
            fontSize="20"
            fontFamily="var(--dg-font-ui)"
            fontWeight="bold"
            fill={color}
          >
            {score}
          </text>
        </svg>

        <div className="score-verdict">
          <span className="score-number" style={{ color }} aria-hidden="true">
            {score}/100
          </span>
          <span className="score-label">{verdict(score)}</span>
        </div>

        <button
          className="score-info-btn"
          onClick={onInfoClick}
          aria-label="How we judge the dead — learn about thresholds and data sources"
          title="How we judge the dead"
        >
          ?
        </button>
      </div>

      {/* Filter chips */}
      <div className="score-filter-chips" role="group" aria-label="Filter by creature type">
        {KIND_ORDER.map(kind => {
          const count = counts[kind] ?? 0;
          if (kind !== 'all' && count === 0) return null;
          return (
            <button
              key={kind}
              className={`filter-chip filter-chip--${kind} ${activeFilter === kind ? 'filter-chip--active' : ''}`}
              aria-pressed={activeFilter === kind}
              onClick={() => onFilterChange(kind)}
            >
              {KIND_LABELS[kind]}
              <span className="filter-chip-count">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
