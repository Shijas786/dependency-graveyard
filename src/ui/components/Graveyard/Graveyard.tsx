// src/ui/components/Graveyard/Graveyard.tsx
// SVG scene root with rolling ground rows and depth.

import { useMemo } from 'react';
import type { Creature, CreatureKind } from '../../../core/types.ts';
import { Tombstone } from './creatures/Tombstone.tsx';
import { Zombie } from './creatures/Zombie.tsx';
import { Vampire } from './creatures/Vampire.tsx';
import { Ghost } from './creatures/Ghost.tsx';
import { Lantern } from './creatures/Lantern.tsx';
import { ScoreDisplay } from './ScoreDisplay.tsx';
import './Graveyard.css';

interface GraveyardProps {
  creatures: Creature[];
  score: number;
  activeFilter: CreatureKind | 'all';
  onFilterChange: (kind: CreatureKind | 'all') => void;
  onCreatureClick: (creature: Creature) => void;
  onInfoClick: () => void;
  ritualCreatures?: Set<string>; // names of ritualised (what-if) creatures
}

/** Creatures per row in the graveyard */
const ROW_SIZE = 8;

/** Size reduction per depth row (farther = smaller) */
const DEPTH_SCALE = [1, 0.88, 0.78, 0.7];

/** Opacity reduction per depth row */
const DEPTH_OPACITY = [1, 0.9, 0.8, 0.72];

function CreatureWrapper({
  creature,
  size,
  onClick,
  isRitual,
}: {
  creature: Creature;
  size: number;
  onClick: () => void;
  isRitual: boolean;
}) {
  const kind = creature.classification.primaryKind;

  if (isRitual) {
    // Show as a rising lantern for ritualised creatures
    return (
      <g style={{ filter: 'drop-shadow(0 0 8px var(--dg-lantern))' }}>
        <Lantern creature={{ ...creature, classification: { ...creature.classification, primaryKind: 'lantern' } }} size={size} onClick={onClick} />
      </g>
    );
  }

  switch (kind) {
    case 'tombstone': return <Tombstone creature={creature} size={size} onClick={onClick} />;
    case 'zombie':    return <Zombie creature={creature} size={size} onClick={onClick} />;
    case 'vampire':   return <Vampire creature={creature} size={size} onClick={onClick} />;
    case 'ghost':     return <Ghost creature={creature} size={size} onClick={onClick} />;
    case 'lantern':   return <Lantern creature={creature} size={size} onClick={onClick} />;
    case 'unknown':   return (
      <g role="listitem" aria-label={`${creature.name}: Unknown — data fetch failed`}>
        <title>{`${creature.name}: Unknown — ${creature.fetchError ?? 'data unavailable'}`}</title>
        <rect x={0} y={0} width={size} height={size} rx={6} fill="var(--dg-surface-raised)" opacity={0.4} />
        <text x={size / 2} y={size * 0.4} textAnchor="middle" fontSize={16} fill="var(--dg-text-muted)" aria-hidden="true">❓</text>
        <text x={size / 2} y={size * 0.65} textAnchor="middle" fontSize={Math.max(5, size * 0.09)} fontFamily="var(--dg-font-mono)" fill="var(--dg-text-muted)">
          {creature.name.length > 9 ? creature.name.slice(0, 8) + '…' : creature.name}
        </text>
      </g>
    );
  }
}

export function Graveyard({
  creatures,
  score,
  activeFilter,
  onFilterChange,
  onCreatureClick,
  onInfoClick,
  ritualCreatures = new Set(),
}: GraveyardProps) {
  const filtered = useMemo(
    () => activeFilter === 'all'
      ? creatures
      : creatures.filter(c => c.classification.primaryKind === activeFilter),
    [creatures, activeFilter]
  );

  // Chunk into rows
  const rows = useMemo(() => {
    const result: Creature[][] = [];
    for (let i = 0; i < filtered.length; i += ROW_SIZE) {
      result.push(filtered.slice(i, i + ROW_SIZE));
    }
    return result;
  }, [filtered]);

  return (
    <div className="graveyard-root">
      <ScoreDisplay
        score={score}
        creatures={creatures}
        activeFilter={activeFilter}
        onFilterChange={onFilterChange}
        onInfoClick={onInfoClick}
      />

      <div className="graveyard-scene-wrap">
        {/* Night sky background */}
        <svg className="graveyard-bg" aria-hidden="true" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--dg-sky-deep)" />
              <stop offset="100%" stopColor="var(--dg-sky-horizon)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#sky-grad)" />
          {/* Stars */}
          {[...Array(40)].map((_, i) => (
            <circle
              key={i}
              cx={(i * 97 + 23) % 1200}
              cy={(i * 53 + 11) % 100}
              r={(i % 3 === 0) ? 1.5 : 1}
              fill="var(--dg-text-primary)"
              opacity={(0.3 + (i % 7) * 0.1)}
            />
          ))}
          {/* Moon */}
          <circle cx={960} cy={48} r={28} fill="var(--dg-tombstone-text)" opacity={0.9} />
          <circle cx={970} cy={42} r={24} fill="var(--dg-sky-deep)" opacity={0.75} />
          {/* Ground horizon */}
          <path d="M0 190 Q300 175 600 185 Q900 195 1200 180 L1200 220 L0 220 Z" fill="var(--dg-ground)" />
        </svg>

        {/* Creature scene — scrollable */}
        <div className="graveyard-scene-scroll">
          <svg
            className="graveyard-scene"
            role="list"
            aria-label={`Graveyard scene: ${filtered.length} package${filtered.length !== 1 ? 's' : ''} shown`}
          >
            {rows.map((row, rowIdx) => {
              const depthIdx = Math.min(rowIdx, DEPTH_SCALE.length - 1);
              const scale = DEPTH_SCALE[depthIdx] ?? 0.7;
              const opacity = DEPTH_OPACITY[depthIdx] ?? 0.72;
              const baseSize = 72;
              const itemSize = Math.round(baseSize * scale);
              const itemSpacing = itemSize + 20;
              const rowY = rowIdx * (itemSize + 30);
              const totalWidth = row.length * itemSpacing;

              return (
                <g
                  key={rowIdx}
                  opacity={opacity}
                  transform={`translate(${24}, ${rowY})`}
                >
                  {row.map((creature, colIdx) => (
                    <g key={creature.name} transform={`translate(${colIdx * itemSpacing}, 0)`}>
                      <CreatureWrapper
                        creature={creature}
                        size={itemSize}
                        onClick={() => onCreatureClick(creature)}
                        isRitual={ritualCreatures.has(creature.name)}
                      />
                    </g>
                  ))}
                  {/* Row ground line */}
                  <line
                    x1={0}
                    y1={itemSize + 8}
                    x2={Math.max(totalWidth, 200)}
                    y2={itemSize + 8}
                    stroke="var(--dg-ground-mound)"
                    strokeWidth={2}
                    opacity={0.4}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Focus ring CSS */}
      <style>{`
        .graveyard-scene g:focus .creature-focus-ring,
        .graveyard-scene g:focus-within .creature-focus-ring {
          opacity: 1 !important;
        }
        .graveyard-scene g[tabindex]:focus {
          outline: none;
        }
      `}</style>
    </div>
  );
}
