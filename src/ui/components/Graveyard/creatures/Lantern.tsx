// src/ui/components/Graveyard/creatures/Lantern.tsx
// Healthy package — warm gold lantern with flame flicker.

import { useReducedMotion } from '../../../hooks/useReducedMotion.ts';
import type { Creature } from '../../../../core/types.ts';

interface LanternProps {
  creature: Creature;
  size?: number;
  onClick: () => void;
}

export function Lantern({ creature, size = 60, onClick }: LanternProps) {
  const reduced = useReducedMotion();
  const ariaLabel = `${creature.name}: Lantern, healthy package. Version ${creature.installedVersion}.`;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }

  const w = size;
  const h = size * 1.3;

  return (
    <>
      <style>{`
        @keyframes lantern-glow-pulse {
          0%, 100% { opacity: 0.3; r: 20px; }
          50% { opacity: 0.5; r: 25px; }
        }
        @keyframes flame-dance {
          0%, 100% { transform: scaleX(1) scaleY(1); }
          25% { transform: scaleX(0.9) scaleY(1.1); }
          50% { transform: scaleX(1.1) scaleY(0.95); }
          75% { transform: scaleX(0.95) scaleY(1.05); }
        }
      `}</style>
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
          {/* Glow halo */}
          <circle
            cx={w / 2}
            cy={h * 0.42}
            r={w * 0.42}
            fill="var(--dg-lantern-glow)"
            style={reduced ? {} : {
              animation: 'lantern-glow-pulse var(--dg-duration-slow) ease-in-out infinite',
            }}
          />

          {/* Lantern pole */}
          <line
            x1={w / 2} y1={h * 0.08}
            x2={w / 2} y2={h * 0.3}
            stroke="var(--dg-tombstone)"
            strokeWidth={2}
            strokeLinecap="round"
          />
          {/* Hook */}
          <path
            d={`M${w / 2} ${h * 0.08} Q${w * 0.6} ${h * 0.04} ${w * 0.6} ${h * 0.08}`}
            stroke="var(--dg-tombstone)"
            strokeWidth={2}
            fill="none"
          />

          {/* Lantern body frame */}
          <rect
            x={w * 0.22}
            y={h * 0.3}
            width={w * 0.56}
            height={h * 0.42}
            rx={6}
            fill="var(--dg-surface-raised)"
            stroke="var(--dg-lantern)"
            strokeWidth={1.5}
          />
          {/* Frame bars */}
          <line x1={w / 2} y1={h * 0.3} x2={w / 2} y2={h * 0.72} stroke="var(--dg-lantern)" strokeWidth={1} opacity={0.5} />
          <line x1={w * 0.22} y1={h * 0.51} x2={w * 0.78} y2={h * 0.51} stroke="var(--dg-lantern)" strokeWidth={1} opacity={0.5} />

          {/* Flame */}
          <g
            style={reduced ? {} : {
              animation: 'flame-dance var(--dg-duration-base) ease-in-out infinite',
              transformOrigin: `${w / 2}px ${h * 0.46}px`,
            }}
          >
            {/* Outer flame */}
            <path
              d={`M${w / 2} ${h * 0.37} C${w * 0.42} ${h * 0.4} ${w * 0.38} ${h * 0.5} ${w / 2} ${h * 0.56}
                 C${w * 0.62} ${h * 0.5} ${w * 0.58} ${h * 0.4} ${w / 2} ${h * 0.37}`}
              fill="var(--dg-lantern)"
              opacity={0.9}
            />
            {/* Inner flame */}
            <path
              d={`M${w / 2} ${h * 0.4} C${w * 0.44} ${h * 0.43} ${w * 0.42} ${h * 0.5} ${w / 2} ${h * 0.53}
                 C${w * 0.58} ${h * 0.5} ${w * 0.56} ${h * 0.43} ${w / 2} ${h * 0.4}`}
              fill="var(--dg-text-primary)"
              opacity={0.7}
            />
          </g>

          {/* Package name */}
          <text
            x={w / 2}
            y={h * 0.84}
            textAnchor="middle"
            fontSize={Math.max(5, w * 0.1)}
            fontFamily="var(--dg-font-mono)"
            fill="var(--dg-text-muted)"
          >
            {creature.name.length > 9 ? creature.name.slice(0, 8) + '…' : creature.name}
          </text>

          {/* Base */}
          <rect
            x={w * 0.3}
            y={h * 0.72}
            width={w * 0.4}
            height={5}
            rx={2}
            fill="var(--dg-tombstone)"
            opacity={0.8}
          />

          {/* Ground shadow */}
          <ellipse cx={w / 2} cy={h * 0.9} rx={w * 0.3} ry={3} fill="rgba(0,0,0,0.2)" />
        </g>

        {/* Focus ring */}
        <rect
          x={0} y={0} width={w} height={h}
          rx={6} fill="none"
          stroke="var(--dg-accent)" strokeWidth={2} opacity={0}
          className="creature-focus-ring"
        />
      </g>
    </>
  );
}
