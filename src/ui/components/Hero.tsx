// src/ui/components/Hero.tsx
// Full-width SVG night graveyard hero scene for the landing / empty state.
// No external images. All colours are --dg-* tokens via inline CSS vars.

import { useReducedMotion } from '../hooks/useReducedMotion.ts';

interface HeroProps {
  /** Called when user clicks "Exhume a famous project" sample buttons */
  onSample: (id: 'legacy' | 'midage' | 'modern') => void;
  isScanning: boolean;
}

export function Hero({ onSample, isScanning }: HeroProps) {
  const reduced = useReducedMotion();

  return (
    <div className="hero-root" aria-labelledby="hero-pitch">
      {/* Night sky SVG scene */}
      <svg
        className="hero-scene"
        viewBox="0 0 1200 340"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        role="presentation"
      >
        <defs>
          <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--dg-sky-deep)" />
            <stop offset="100%" stopColor="var(--dg-sky-horizon)" />
          </linearGradient>
          <linearGradient id="hero-fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--dg-sky-horizon)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--dg-sky-horizon)" stopOpacity="0.4" />
          </linearGradient>
          <radialGradient id="moon-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--dg-tombstone-text)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--dg-tombstone-text)" stopOpacity="0" />
          </radialGradient>
          <filter id="fog-blur">
            <feGaussianBlur stdDeviation="8" />
          </filter>
        </defs>

        {/* Sky background */}
        <rect width="1200" height="340" fill="url(#hero-sky)" />

        {/* Stars */}
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="var(--dg-text-primary)" opacity={s.o} />
        ))}

        {/* Blood moon */}
        <circle cx={900} cy={72} r={60} fill="url(#moon-glow)" />
        <circle cx={900} cy={72} r={44} fill="var(--dg-tombstone-text)" opacity={0.92} />
        {/* Moon crescent shadow */}
        <ellipse cx={916} cy={64} rx={38} ry={40} fill="var(--dg-sky-deep)" opacity={0.6} />

        {/* Dead trees — left */}
        <g opacity="0.7">
          <line x1={80} y1={260} x2={80} y2={140} stroke="var(--dg-tombstone)" strokeWidth={6} strokeLinecap="round" />
          <line x1={80} y1={180} x2={42} y2={148} stroke="var(--dg-tombstone)" strokeWidth={3} strokeLinecap="round" />
          <line x1={80} y1={160} x2={114} y2={136} stroke="var(--dg-tombstone)" strokeWidth={3} strokeLinecap="round" />
          <line x1={80} y1={148} x2={58} y2={128} stroke="var(--dg-tombstone)" strokeWidth={2} strokeLinecap="round" />
          <line x1={80} y1={148} x2={96} y2={124} stroke="var(--dg-tombstone)" strokeWidth={2} strokeLinecap="round" />
          <line x1={42} y1={148} x2={28} y2={134} stroke="var(--dg-tombstone)" strokeWidth={1.5} strokeLinecap="round" />
          <line x1={42} y1={148} x2={38} y2={130} stroke="var(--dg-tombstone)" strokeWidth={1.5} strokeLinecap="round" />
        </g>

        {/* Dead trees — right */}
        <g opacity="0.65">
          <line x1={1120} y1={280} x2={1120} y2={152} stroke="var(--dg-tombstone)" strokeWidth={5} strokeLinecap="round" />
          <line x1={1120} y1={196} x2={1082} y2={168} stroke="var(--dg-tombstone)" strokeWidth={3} strokeLinecap="round" />
          <line x1={1120} y1={176} x2={1152} y2={158} stroke="var(--dg-tombstone)" strokeWidth={3} strokeLinecap="round" />
          <line x1={1082} y1={168} x2={1066} y2={154} stroke="var(--dg-tombstone)" strokeWidth={2} strokeLinecap="round" />
          <line x1={1082} y1={168} x2={1072} y2={150} stroke="var(--dg-tombstone)" strokeWidth={2} strokeLinecap="round" />
        </g>

        {/* Iron gate */}
        <g transform="translate(560,200)">
          {/* Gate posts */}
          <rect x={-6} y={-80} width={12} height={80} fill="var(--dg-tombstone)" rx={2} />
          <rect x={74} y={-80} width={12} height={80} fill="var(--dg-tombstone)" rx={2} />
          {/* Post caps */}
          <path d="M-6,-80 L0,-94 L6,-80 Z" fill="var(--dg-tombstone)" />
          <path d="M74,-80 L80,-94 L86,-80 Z" fill="var(--dg-tombstone)" />
          {/* Gate bars */}
          {[0, 10, 20, 30, 40, 50, 60, 70, 80].map((x, i) => (
            <g key={i}>
              <line x1={x} y1={-72} x2={x} y2={0} stroke="var(--dg-tombstone)" strokeWidth={3.5} strokeLinecap="round" />
              <path d={`M${x - 3},-72 L${x},-82 L${x + 3},-72 Z`} fill="var(--dg-tombstone)" />
            </g>
          ))}
          {/* Horizontal bars */}
          <rect x={-6} y={-56} width={92} height={5} fill="var(--dg-tombstone)" rx={1} />
          <rect x={-6} y={-32} width={92} height={5} fill="var(--dg-tombstone)" rx={1} />
          {/* Top arch */}
          <path d="M-6,-72 Q40,-105 86,-72" fill="none" stroke="var(--dg-tombstone)" strokeWidth={5} />
          {/* Skull in arch */}
          <circle cx={40} cy={-80} r={9} fill="var(--dg-tombstone)" />
          <circle cx={36} cy={-82} r={3} fill="var(--dg-sky-deep)" />
          <circle cx={44} cy={-82} r={3} fill="var(--dg-sky-deep)" />
          <path d="M34,-76 Q40,-72 46,-76" fill="none" stroke="var(--dg-sky-deep)" strokeWidth={1.5} />
        </g>

        {/* Background tombstones */}
        {BG_STONES.map((s, i) => (
          <g key={i} transform={`translate(${s.x},${s.y}) scale(${s.scale})`} opacity={s.opacity}>
            <rect x={-14} y={-32} width={28} height={28} rx={4} fill="var(--dg-tombstone)" />
            <ellipse cx={0} cy={-32} rx={12} ry={6} fill="var(--dg-tombstone)" />
            <ellipse cx={0} cy={8} rx={16} ry={5} fill="var(--dg-ground-mound)" />
          </g>
        ))}

        {/* Ground */}
        <path
          d="M0 280 Q200 265 400 275 Q600 285 800 272 Q1000 260 1200 270 L1200 340 L0 340 Z"
          fill="var(--dg-ground)"
        />
        <path
          d="M0 280 Q200 265 400 275 Q600 285 800 272 Q1000 260 1200 270"
          fill="none"
          stroke="var(--dg-ground-mound)"
          strokeWidth={2}
          opacity={0.5}
        />

        {/* Fog layers */}
        <g style={reduced ? {} : { animation: 'hero-fog-drift 18s ease-in-out infinite' }}>
          <ellipse cx={300} cy={292} rx={280} ry={40} fill="var(--dg-sky-horizon)" opacity={0.18} filter="url(#fog-blur)" />
        </g>
        <g style={reduced ? {} : { animation: 'hero-fog-drift2 24s ease-in-out infinite' }}>
          <ellipse cx={900} cy={300} rx={350} ry={50} fill="var(--dg-sky-horizon)" opacity={0.14} filter="url(#fog-blur)" />
        </g>
        <ellipse cx={600} cy={310} rx={500} ry={55} fill="url(#hero-fog)" opacity={0.9} />
      </svg>

      <style>{`
        @keyframes hero-fog-drift {
          0%, 100% { transform: translateX(-30px); }
          50% { transform: translateX(30px); }
        }
        @keyframes hero-fog-drift2 {
          0%, 100% { transform: translateX(40px); }
          50% { transform: translateX(-40px); }
        }
      `}</style>

      {/* Pitch text */}
      <div className="hero-content">
        <p className="hero-pitch" id="hero-pitch">
          Your <code>package.json</code> is a graveyard.<br />
          <span className="hero-pitch-sub">See which dependencies are already dead.</span>
        </p>

        <div className="hero-samples" role="group" aria-label="One-click sample projects">
          <p className="hero-samples-label">Exhume a famous project:</p>
          <div className="hero-samples-row">
            <button
              className="hero-sample-btn hero-sample-btn--doom"
              onClick={() => onSample('legacy')}
              disabled={isScanning}
              aria-label="Load legacy Express app — 2016-era haunted stack with Zombies, Vampires, Tombstones and Ghosts"
            >
              <span className="hero-sample-icon" aria-hidden="true">💀</span>
              <span className="hero-sample-name">Legacy Express App</span>
              <span className="hero-sample-desc">2016-era haunted stack</span>
            </button>
            <button
              className="hero-sample-btn hero-sample-btn--mid"
              onClick={() => onSample('midage')}
              disabled={isScanning}
              aria-label="Load mid-age React app — mixed health dependencies"
            >
              <span className="hero-sample-icon" aria-hidden="true">👻</span>
              <span className="hero-sample-name">Mid-age React App</span>
              <span className="hero-sample-desc">Mixed health</span>
            </button>
            <button
              className="hero-sample-btn hero-sample-btn--safe"
              onClick={() => onSample('modern')}
              disabled={isScanning}
              aria-label="Load modern healthy app — up-to-date stack"
            >
              <span className="hero-sample-icon" aria-hidden="true">🏮</span>
              <span className="hero-sample-name">Modern App</span>
              <span className="hero-sample-desc">Up-to-date stack</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Pre-computed stars so the SVG is deterministic
const STARS = Array.from({ length: 50 }, (_, i) => ({
  x: (i * 97 + 23) % 1200,
  y: (i * 53 + 11) % 180,
  r: i % 3 === 0 ? 1.5 : 1,
  o: 0.3 + (i % 7) * 0.1,
}));

// Background tombstone positions
const BG_STONES = [
  { x: 160, y: 274, scale: 0.7, opacity: 0.5 },
  { x: 240, y: 280, scale: 0.9, opacity: 0.6 },
  { x: 350, y: 270, scale: 0.6, opacity: 0.4 },
  { x: 450, y: 278, scale: 0.8, opacity: 0.5 },
  { x: 740, y: 272, scale: 0.7, opacity: 0.5 },
  { x: 830, y: 268, scale: 0.85, opacity: 0.55 },
  { x: 950, y: 276, scale: 0.65, opacity: 0.45 },
  { x: 1040, y: 274, scale: 0.75, opacity: 0.5 },
];
