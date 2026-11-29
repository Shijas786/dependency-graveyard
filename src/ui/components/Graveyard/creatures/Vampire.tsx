// src/ui/components/Graveyard/creatures/Vampire.tsx
// CVE-affected package — coffin with glowing eyes.
// Size and eye colour driven by CVE severity.

import { useReducedMotion } from '../../../hooks/useReducedMotion.ts';
import type { Creature } from '../../../../core/types.ts';

interface VampireProps {
  creature: Creature;
  size?: number;
  onClick: () => void;
}

function severityColor(severity: string): string {
  switch (severity) {
    case 'critical': return 'var(--dg-vampire-crit)';
    case 'high':     return 'var(--dg-vampire-high)';
    case 'medium':   return 'var(--dg-vampire-med)';
    default:         return 'var(--dg-vampire-low)';
  }
}

function severityScale(severity: string): number {
  switch (severity) {
    case 'critical': return 1.0;
    case 'high':     return 0.85;
    case 'medium':   return 0.72;
    default:         return 0.6;
  }
}

export function Vampire({ creature, size = 70, onClick }: VampireProps) {
  const reduced = useReducedMotion();
  const severity = creature.classification.topSeverity ?? 'low';
  const sc = severityColor(severity);
  const scale = severityScale(severity);
  const cveCount = creature.cves.length;
  const ariaLabel = `${creature.name}: Vampire, ${cveCount} CVE${cveCount !== 1 ? 's' : ''}, highest severity ${severity}.`;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }

  // Wing flap on hover via CSS
  const wingAnimStyle = reduced ? {} : {};

  const w = size * scale;
  const h = size * scale * 1.1;
  const offsetX = (size - w) / 2;
  const offsetY = size * 0.1;

  return (
    <>
      <style>{`
        @keyframes wing-flap {
          0%, 100% { transform: scaleX(1); }
          50% { transform: scaleX(1.3); }
        }
        .vampire-wings:hover, .vampire-wings:focus-within {
          animation: ${reduced ? 'none' : 'wing-flap var(--dg-duration-fast) ease-in-out 3'};
        }
      `}</style>
      <g
        role="listitem"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        aria-label={ariaLabel}
        style={{ cursor: 'pointer', outline: 'none' }}
        className="vampire-wings"
      >
        <title>{ariaLabel}</title>
        <g role="img" aria-label={ariaLabel} transform={`translate(${offsetX}, ${offsetY})`}>
          {/* Coffin shadow */}
          <ellipse cx={w / 2} cy={h + 5} rx={w * 0.44} ry={5} fill="rgba(0,0,0,0.5)" />

          {/* Wings */}
          <path
            d={`M${w * 0.15} ${h * 0.4} C${-w * 0.15} ${h * 0.1} ${-w * 0.2} ${h * 0.5} ${w * 0.15} ${h * 0.5}`}
            fill={sc}
            opacity={0.6}
            style={wingAnimStyle}
          />
          <path
            d={`M${w * 0.85} ${h * 0.4} C${w * 1.15} ${h * 0.1} ${w * 1.2} ${h * 0.5} ${w * 0.85} ${h * 0.5}`}
            fill={sc}
            opacity={0.6}
            style={wingAnimStyle}
          />

          {/* Coffin shape */}
          <path
            d={`M${w * 0.3} ${h * 0.08} L${w * 0.7} ${h * 0.08}
               L${w * 0.85} ${h * 0.25} L${w * 0.85} ${h * 0.9}
               L${w * 0.15} ${h * 0.9} L${w * 0.15} ${h * 0.25} Z`}
            fill="var(--dg-surface-raised)"
            stroke={sc}
            strokeWidth={1.5}
          />

          {/* Cross on coffin */}
          <line x1={w * 0.5} y1={h * 0.2} x2={w * 0.5} y2={h * 0.65} stroke={sc} strokeWidth={1.5} />
          <line x1={w * 0.3} y1={h * 0.38} x2={w * 0.7} y2={h * 0.38} stroke={sc} strokeWidth={1.5} />

          {/* Glowing eyes */}
          <ellipse cx={w * 0.37} cy={h * 0.52} rx={w * 0.07} ry={h * 0.06} fill={sc} opacity={0.95} />
          <ellipse cx={w * 0.63} cy={h * 0.52} rx={w * 0.07} ry={h * 0.06} fill={sc} opacity={0.95} />
          {/* Eye glow */}
          <ellipse cx={w * 0.37} cy={h * 0.52} rx={w * 0.1} ry={h * 0.09} fill={sc} opacity={0.3} />
          <ellipse cx={w * 0.63} cy={h * 0.52} rx={w * 0.1} ry={h * 0.09} fill={sc} opacity={0.3} />

          {/* Package name */}
          <text
            x={w / 2}
            y={h * 0.78}
            textAnchor="middle"
            fontSize={Math.max(5, w * 0.1)}
            fontFamily="var(--dg-font-mono)"
            fill="var(--dg-tombstone-text)"
            opacity={0.8}
          >
            {creature.name.length > 9 ? creature.name.slice(0, 8) + '…' : creature.name}
          </text>

          {/* CVE badge */}
          <g transform={`translate(${w * 0.62}, 0)`}>
            <circle r={9} cx={0} cy={0} fill={sc} />
            <text
              x={0} y={4}
              textAnchor="middle"
              fontSize={8}
              fontFamily="var(--dg-font-ui)"
              fontWeight="bold"
              fill="var(--dg-text-primary)"
            >
              {cveCount}
            </text>
          </g>

          {/* Ground */}
          <rect
            x={w * 0.1}
            y={h * 0.9}
            width={w * 0.8}
            height={8}
            rx={2}
            fill="var(--dg-ground-mound)"
            opacity={0.7}
          />
        </g>

        {/* Focus ring */}
        <rect
          x={0} y={0} width={size} height={size + 10}
          rx={6} fill="none"
          stroke="var(--dg-accent)" strokeWidth={2} opacity={0}
          className="creature-focus-ring"
        />
      </g>
    </>
  );
}
