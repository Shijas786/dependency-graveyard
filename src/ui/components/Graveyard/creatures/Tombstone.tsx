// src/ui/components/Graveyard/creatures/Tombstone.tsx
// Dead package — no npm release for ≥ 3 years.
// Engraved name in serif font, "Last seen YYYY", static.

import type { Creature } from '../../../../core/types.ts';

interface TombstoneProps {
  creature: Creature;
  size?: number;
  onClick: () => void;
}

export function Tombstone({ creature, size = 70, onClick }: TombstoneProps) {
  const year = creature.lastPublishDate?.getFullYear() ?? '???';
  const age = creature.lastPublishDate
    ? new Date().getFullYear() - creature.lastPublishDate.getFullYear()
    : 0;
  const isCracked = age >= 5;
  const ariaLabel = `${creature.name}: Tombstone, dead package. Last seen ${year}, no release in ~${age} years.`;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }

  const w = size;
  const h = size * 1.3;

  return (
    <g
      role="listitem"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      aria-label={ariaLabel}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <title>{ariaLabel}</title>
      <g role="img" aria-label={ariaLabel}>
        {/* Shadow */}
        <ellipse cx={w / 2} cy={h + 4} rx={w * 0.42} ry={4} fill="rgba(0,0,0,0.4)" />

        {/* Stone body */}
        <rect
          x={w * 0.1}
          y={h * 0.15}
          width={w * 0.8}
          height={h * 0.72}
          rx={w * 0.12}
          fill="var(--dg-tombstone)"
          stroke="var(--dg-tombstone-text)"
          strokeWidth={1}
          opacity={0.9}
        />
        {/* Rounded top */}
        <ellipse
          cx={w / 2}
          cy={h * 0.15}
          rx={w * 0.4}
          ry={w * 0.1}
          fill="var(--dg-tombstone)"
          stroke="var(--dg-tombstone-text)"
          strokeWidth={1}
        />

        {/* Crack — only for very old packages */}
        {isCracked && (
          <>
            <path
              d={`M${w * 0.45} ${h * 0.25} L${w * 0.42} ${h * 0.4} L${w * 0.47} ${h * 0.5} L${w * 0.44} ${h * 0.65}`}
              stroke="var(--dg-sky-deep)"
              strokeWidth={1.5}
              fill="none"
              opacity={0.5}
            />
            <path
              d={`M${w * 0.6} ${h * 0.3} L${w * 0.63} ${h * 0.45}`}
              stroke="var(--dg-sky-deep)"
              strokeWidth={1}
              fill="none"
              opacity={0.4}
            />
          </>
        )}

        {/* Package name — serif engraving */}
        <text
          x={w / 2}
          y={h * 0.42}
          textAnchor="middle"
          fontFamily="var(--dg-font-grave)"
          fontSize={Math.max(6, w * 0.11)}
          fill="var(--dg-tombstone-text)"
          opacity={0.95}
        >
          {creature.name.length > 10 ? creature.name.slice(0, 9) + '…' : creature.name}
        </text>

        {/* Version */}
        <text
          x={w / 2}
          y={h * 0.56}
          textAnchor="middle"
          fontFamily="var(--dg-font-grave)"
          fontSize={Math.max(5, w * 0.085)}
          fill="var(--dg-tombstone-text)"
          opacity={0.75}
        >
          v{creature.installedVersion}
        </text>

        {/* Last seen YYYY */}
        <text
          x={w / 2}
          y={h * 0.7}
          textAnchor="middle"
          fontFamily="var(--dg-font-grave)"
          fontSize={Math.max(5, w * 0.08)}
          fill="var(--dg-tombstone-text)"
          opacity={0.7}
        >
          Last seen {year}
        </text>

        {/* RIP epitaph */}
        <text
          x={w / 2}
          y={h * 0.84}
          textAnchor="middle"
          fontFamily="var(--dg-font-grave)"
          fontSize={Math.max(5, w * 0.095)}
          fill="var(--dg-tombstone-text)"
          opacity={0.6}
          fontStyle="italic"
        >
          R.I.P.
        </text>

        {/* Ground mound */}
        <ellipse
          cx={w / 2}
          cy={h + 2}
          rx={w * 0.42}
          ry={8}
          fill="var(--dg-ground-mound)"
          opacity={0.6}
        />
        {/* Stone base */}
        <rect
          x={w * 0.08}
          y={h * 0.84}
          width={w * 0.84}
          height={h * 0.1}
          rx={3}
          fill="var(--dg-tombstone)"
          opacity={0.8}
        />
      </g>

      {/* Focus ring */}
      <rect
        x={0}
        y={0}
        width={w}
        height={h + 8}
        rx={6}
        fill="none"
        stroke="var(--dg-accent)"
        strokeWidth={2}
        opacity={0}
        className="creature-focus-ring"
      />
    </g>
  );
}
