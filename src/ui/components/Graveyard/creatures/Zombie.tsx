// src/ui/components/Graveyard/creatures/Zombie.tsx
// Deprecated package — zombie hand rising from soil with package tag.

import { useReducedMotion } from '../../../hooks/useReducedMotion.ts';
import type { Creature } from '../../../../core/types.ts';

interface ZombieProps {
  creature: Creature;
  size?: number;
  onClick: () => void;
}

export function Zombie({ creature, size = 70, onClick }: ZombieProps) {
  const reduced = useReducedMotion();
  const ariaLabel = `${creature.name}: Zombie, deprecated package. ${creature.deprecationMessage ?? 'Deprecation message unavailable.'}`;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }

  const w = size;
  const h = size * 1.2;
  const animStyle = reduced ? {} : {
    animation: 'zombie-sway var(--dg-duration-crawl) ease-in-out infinite',
  };

  return (
    <>
      <style>{`
        @keyframes zombie-sway {
          0%, 100% { transform: rotate(-4deg) translateX(-2px); }
          50% { transform: rotate(4deg) translateX(2px); }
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
        <g role="img" aria-label={ariaLabel} style={{ ...animStyle, transformOrigin: `${w / 2}px ${h}px` }}>
          {/* Zombie glow aura */}
          <ellipse
            cx={w / 2}
            cy={h * 0.6}
            rx={w * 0.5}
            ry={h * 0.4}
            fill="var(--dg-zombie-glow)"
          />

          {/* Soil mound */}
          <ellipse
            cx={w / 2}
            cy={h * 0.85}
            rx={w * 0.45}
            ry={9}
            fill="var(--dg-ground-mound)"
          />

          {/* Arm rising from ground */}
          <path
            d={`M${w * 0.3} ${h * 0.85} Q${w * 0.3} ${h * 0.4} ${w * 0.38} ${h * 0.2}`}
            stroke="var(--dg-zombie)"
            strokeWidth={w * 0.12}
            fill="none"
            strokeLinecap="round"
            opacity={0.95}
          />

          {/* Hand / fingers */}
          <circle cx={w * 0.38} cy={h * 0.2} r={w * 0.1} fill="var(--dg-zombie)" opacity={0.95} />
          {/* Fingers */}
          <line x1={w * 0.3} y1={h * 0.18} x2={w * 0.28} y2={h * 0.07} stroke="var(--dg-zombie)" strokeWidth={w * 0.055} strokeLinecap="round" opacity={0.9} />
          <line x1={w * 0.38} y1={h * 0.14} x2={w * 0.37} y2={h * 0.03} stroke="var(--dg-zombie)" strokeWidth={w * 0.055} strokeLinecap="round" opacity={0.9} />
          <line x1={w * 0.46} y1={h * 0.17} x2={w * 0.49} y2={h * 0.06} stroke="var(--dg-zombie)" strokeWidth={w * 0.055} strokeLinecap="round" opacity={0.9} />

          {/* Package tag held in hand */}
          <g transform={`translate(${w * 0.5}, ${h * 0.08})`}>
            <rect
              x={-w * 0.22}
              y={-h * 0.07}
              width={w * 0.44}
              height={h * 0.14}
              rx={3}
              fill="var(--dg-surface-raised)"
              stroke="var(--dg-zombie)"
              strokeWidth={1}
            />
            <text
              x={0}
              y={h * 0.025}
              textAnchor="middle"
              fontSize={Math.max(5, w * 0.085)}
              fontFamily="var(--dg-font-mono)"
              fill="var(--dg-zombie)"
            >
              {creature.name.length > 9 ? creature.name.slice(0, 8) + '…' : creature.name}
            </text>
          </g>

          {/* Soil broken chunks */}
          <ellipse cx={w * 0.22} cy={h * 0.82} rx={5} ry={3} fill="var(--dg-ground)" opacity={0.8} />
          <ellipse cx={w * 0.65} cy={h * 0.8} rx={4} ry={2.5} fill="var(--dg-ground)" opacity={0.8} />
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
