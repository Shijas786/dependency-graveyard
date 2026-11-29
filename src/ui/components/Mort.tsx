// src/ui/components/Mort.tsx
// "Mort" — the friendly gravedigger ghost mascot.
// Inline SVG component; no external images.
// Lantern colour reflects the haunting score band.

import { useReducedMotion } from '../hooks/useReducedMotion.ts';

export type MortMode = 'idle' | 'digging' | 'done';

interface MortProps {
  score?: number;       // 0–100 haunting score, drives lantern colour
  mode?: MortMode;
  size?: number;        // pixel size of the bounding box (default 80)
  label?: string;       // accessible label override
}

/** Map score band to lantern colour token */
function lanternColor(score: number): string {
  if (score <= 30) return 'var(--dg-score-safe)';
  if (score <= 60) return 'var(--dg-score-warn)';
  return 'var(--dg-score-doom)';
}

export function Mort({ score = 0, mode = 'idle', size = 80, label }: MortProps) {
  const reduced = useReducedMotion();
  const lc = lanternColor(score);
  const ariaLabel = label ?? `Mort the gravedigger ghost, haunting score ${score}`;

  // Digging animation: Mort bobs up and down
  const digAnimation = reduced ? '' : 'mort-dig';
  const floatAnimation = reduced ? '' : 'mort-float';

  return (
    <>
      <style>{`
        @keyframes mort-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes mort-dig {
          0%, 100% { transform: translateY(0) rotate(-3deg); }
          25% { transform: translateY(4px) rotate(3deg); }
          50% { transform: translateY(2px) rotate(-2deg); }
          75% { transform: translateY(5px) rotate(2deg); }
        }
        @keyframes lantern-flicker {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
          75% { opacity: 0.9; }
        }
      `}</style>
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        role="img"
        aria-label={ariaLabel}
        style={{
          animation: mode === 'digging'
            ? `${digAnimation} var(--dg-duration-crawl) ease-in-out infinite`
            : `${floatAnimation} var(--dg-duration-slow) ease-in-out infinite`,
          display: 'block',
        }}
      >
        {/* Ghost body */}
        <ellipse cx="40" cy="36" rx="18" ry="22" fill="var(--dg-ghost)" opacity="0.92" />
        {/* Ghost robe bottom — wavy */}
        <path
          d="M22 52 Q25 60 29 54 Q33 48 37 56 Q41 64 45 56 Q49 48 53 54 Q57 60 58 52"
          fill="var(--dg-ghost)"
          opacity="0.85"
        />
        {/* Eyes */}
        <ellipse cx="35" cy="34" rx="3" ry="4" fill="var(--dg-sky-deep)" />
        <ellipse cx="45" cy="34" rx="3" ry="4" fill="var(--dg-sky-deep)" />
        {/* Pupils */}
        <circle cx="35" cy="35" r="1.5" fill="var(--dg-accent)" />
        <circle cx="45" cy="35" r="1.5" fill="var(--dg-accent)" />
        {/* Smile */}
        <path d="M37 42 Q40 45 43 42" stroke="var(--dg-sky-deep)" strokeWidth="1.5" fill="none" strokeLinecap="round" />

        {/* Hat — tiny top hat */}
        <rect x="31" y="12" width="18" height="2" rx="1" fill="var(--dg-tombstone)" />
        <rect x="33" y="6" width="14" height="8" rx="2" fill="var(--dg-tombstone)" />
        {/* Hat band */}
        <rect x="33" y="11" width="14" height="2" fill="var(--dg-accent)" />

        {/* Shovel (digging mode) */}
        {mode === 'digging' && (
          <g>
            <line x1="58" y1="20" x2="62" y2="52" stroke="var(--dg-tombstone)" strokeWidth="2" strokeLinecap="round" />
            <rect x="58" y="50" width="8" height="6" rx="1" fill="var(--dg-zombie)" />
          </g>
        )}

        {/* Lantern */}
        <g
          transform="translate(14, 38)"
          style={{
            animation: `lantern-flicker var(--dg-duration-base) ease-in-out infinite`,
          }}
        >
          {/* Lantern glow */}
          <circle cx="8" cy="8" r="10" fill={lc} opacity="0.2" />
          {/* Lantern body */}
          <rect x="4" y="4" width="8" height="10" rx="2" fill="var(--dg-surface-raised)" stroke={lc} strokeWidth="1" />
          {/* Lantern flame */}
          <ellipse cx="8" cy="8" rx="2.5" ry="3" fill={lc} opacity="0.9" />
          <ellipse cx="8" cy="6" rx="1.5" ry="2" fill="var(--dg-lantern)" opacity="0.95" />
          {/* Handle */}
          <path d="M6 4 Q8 1 10 4" stroke={lc} strokeWidth="1" fill="none" />
        </g>
      </svg>
    </>
  );
}
