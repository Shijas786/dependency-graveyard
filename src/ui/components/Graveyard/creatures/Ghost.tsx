// src/ui/components/Graveyard/creatures/Ghost.tsx
// Outdated major version — translucent figure.
// Opacity driven by majors-behind count; slow vertical drift.

import { useReducedMotion } from '../../../hooks/useReducedMotion.ts';
import type { Creature } from '../../../../core/types.ts';

interface GhostProps {
  creature: Creature;
  size?: number;
  onClick: () => void;
}

export function Ghost({ creature, size = 70, onClick }: GhostProps) {
  const reduced = useReducedMotion();
  const mb = creature.classification.majorsBehind;
  // More majors behind → less opaque (more ghostly)
  // 2 behind → 0.75, 3 → 0.6, 4 → 0.5, 5+ → 0.35
  const opacity = Math.max(0.3, 0.9 - mb * 0.12);
  const ariaLabel = `${creature.name}: Ghost, ${mb} major version${mb !== 1 ? 's' : ''} behind latest (v${creature.installedVersion} installed, v${creature.latestVersion} latest).`;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }

  const w = size;
  const h = size * 1.1;

  return (
    <>
      <style>{`
        @keyframes ghost-drift {
          0%, 100% { transform: translateY(0); opacity: var(--ghost-op); }
          33% { transform: translateY(-6px); opacity: calc(var(--ghost-op) * 0.8); }
          66% { transform: translateY(3px); opacity: calc(var(--ghost-op) * 1.1); }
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
        <g
          role="img"
          aria-label={ariaLabel}
          opacity={opacity}
          style={reduced ? {} : {
            animation: `ghost-drift var(--dg-duration-crawl) ease-in-out infinite`,
            // CSS var can't be set inline in React easily, use a workaround with style
          }}
        >
          {/* Ghost trail */}
          <ellipse
            cx={w / 2}
            cy={h * 0.6}
            rx={w * 0.35}
            ry={h * 0.45}
            fill="var(--dg-ghost-trail)"
          />

          {/* Ghost body */}
          <path
            d={`M${w * 0.2} ${h * 0.65}
               Q${w * 0.2} ${h * 0.15} ${w * 0.5} ${h * 0.15}
               Q${w * 0.8} ${h * 0.15} ${w * 0.8} ${h * 0.65}
               Q${w * 0.72} ${h * 0.75} ${w * 0.63} ${h * 0.68}
               Q${w * 0.5} ${h * 0.78} ${w * 0.37} ${h * 0.68}
               Q${w * 0.28} ${h * 0.75} ${w * 0.2} ${h * 0.65}`}
            fill="var(--dg-ghost)"
          />

          {/* Eyes */}
          <ellipse cx={w * 0.38} cy={h * 0.37} rx={w * 0.07} ry={h * 0.08} fill="var(--dg-sky-deep)" opacity={0.8} />
          <ellipse cx={w * 0.62} cy={h * 0.37} rx={w * 0.07} ry={h * 0.08} fill="var(--dg-sky-deep)" opacity={0.8} />
          {/* Iris — sad expression */}
          <circle cx={w * 0.38} cy={h * 0.39} r={w * 0.035} fill="var(--dg-ghost-trail)" opacity={0.9} />
          <circle cx={w * 0.62} cy={h * 0.39} r={w * 0.035} fill="var(--dg-ghost-trail)" opacity={0.9} />

          {/* Sad mouth */}
          <path
            d={`M${w * 0.4} ${h * 0.52} Q${w * 0.5} ${h * 0.49} ${w * 0.6} ${h * 0.52}`}
            stroke="var(--dg-sky-deep)"
            strokeWidth={1.5}
            fill="none"
            strokeLinecap="round"
            opacity={0.7}
          />

          {/* Package name on the ghost's sheet */}
          <text
            x={w / 2}
            y={h * 0.6}
            textAnchor="middle"
            fontSize={Math.max(5, w * 0.085)}
            fontFamily="var(--dg-font-mono)"
            fill="var(--dg-sky-deep)"
            opacity={0.7}
          >
            {creature.name.length > 9 ? creature.name.slice(0, 8) + '…' : creature.name}
          </text>

          {/* Majors-behind badge */}
          <g transform={`translate(${w * 0.78}, ${h * 0.1})`}>
            <circle r={9} cx={0} cy={0} fill="var(--dg-ghost)" stroke="var(--dg-ghost-trail)" strokeWidth={1} />
            <text
              x={0} y={4}
              textAnchor="middle"
              fontSize={8}
              fontFamily="var(--dg-font-ui)"
              fontWeight="bold"
              fill="var(--dg-sky-deep)"
            >
              -{mb}
            </text>
          </g>

          {/* Ground shadow */}
          <ellipse cx={w / 2} cy={h * 0.82} rx={w * 0.3} ry={3} fill="rgba(0,0,0,0.2)" />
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
