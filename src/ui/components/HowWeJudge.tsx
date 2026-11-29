// src/ui/components/HowWeJudge.tsx
// "How we judge the dead" popover explaining thresholds and data sources.

import { useEffect, useRef } from 'react';

interface HowWeJudgeProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowWeJudge({ isOpen, onClose }: HowWeJudgeProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="how-we-judge-backdrop" onClick={onClose} aria-hidden="true">
      <div
        ref={dialogRef}
        className="how-we-judge-panel"
        role="dialog"
        aria-modal="true"
        aria-label="How we judge the dead"
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
      >
        <div className="how-we-judge-header">
          <h2 id="how-judge-title">⚖️ How we judge the dead</h2>
          <button className="how-we-judge-close" onClick={onClose} aria-label="Close popover">✕</button>
        </div>

        <div className="how-we-judge-body">
          <h3>Creature thresholds</h3>
          <table className="how-judge-table">
            <thead>
              <tr>
                <th>Creature</th>
                <th>Condition</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>🧟 Zombie</td><td><code>deprecated</code> field set in npm packument</td></tr>
              <tr><td>🧛 Vampire</td><td>≥ 1 CVE in OSV.dev for the installed version</td></tr>
              <tr><td>🪦 Tombstone</td><td>No npm release for ≥ 3 calendar years</td></tr>
              <tr><td>👻 Ghost</td><td>Installed major version ≥ 2 behind latest</td></tr>
              <tr><td>🏮 Lantern</td><td>None of the above</td></tr>
            </tbody>
          </table>

          <h3>Priority</h3>
          <p>When a package matches multiple conditions, we display the highest threat: Zombie &gt; Vampire &gt; Tombstone &gt; Ghost &gt; Lantern. All matched conditions are shown in the autopsy.</p>

          <h3>Data sources</h3>
          <ul>
            <li><strong>npm Registry</strong> — <code>registry.npmjs.org/&lt;package&gt;</code> for packument (deprecation, versions, publish dates)</li>
            <li><strong>npm Downloads</strong> — <code>api.npmjs.org/downloads/point/last-week/&lt;package&gt;</code></li>
            <li><strong>OSV.dev</strong> — <code>api.osv.dev/v1/querybatch</code> for CVE data (npm ecosystem)</li>
          </ul>

          <h3>Haunting score</h3>
          <p>Score = sum of threat weights / (packages × 10) × 100, clamped to [0, 100].</p>
          <ul>
            <li>Zombie: 10 pts</li>
            <li>Vampire critical: 10 pts, high: 8, medium: 5, low: 3</li>
            <li>Tombstone: 6 pts</li>
            <li>Ghost: 2 pts × majors behind (max 5)</li>
            <li>Lantern: 0 pts</li>
          </ul>

          <p className="how-judge-note">No data is stored. All fetches go directly from your browser to public APIs.</p>
        </div>
      </div>

      <style>{`
        .how-we-judge-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          z-index: 300;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }
        .how-we-judge-panel {
          background: var(--dg-surface);
          border: 1px solid var(--dg-border);
          border-radius: 12px;
          max-width: 540px;
          width: 100%;
          max-height: 80vh;
          overflow-y: auto;
          padding: 1.5rem;
          position: relative;
        }
        .how-we-judge-panel:focus { outline: none; }
        .how-we-judge-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
          border-bottom: 1px solid var(--dg-border);
          padding-bottom: 0.75rem;
        }
        .how-we-judge-header h2 {
          font-size: var(--dg-text-lg);
          color: var(--dg-text-primary);
          margin: 0;
        }
        .how-we-judge-close {
          background: none;
          border: none;
          color: var(--dg-text-muted);
          cursor: pointer;
          font-size: var(--dg-text-lg);
          padding: 0.25rem;
          border-radius: 4px;
          line-height: 1;
        }
        .how-we-judge-close:hover, .how-we-judge-close:focus {
          color: var(--dg-text-primary);
          outline: 2px solid var(--dg-accent);
        }
        .how-we-judge-body h3 {
          font-size: var(--dg-text-sm);
          color: var(--dg-text-muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin: 1rem 0 0.5rem;
        }
        .how-we-judge-body p {
          font-size: var(--dg-text-sm);
          color: var(--dg-text-primary);
          line-height: 1.6;
          margin: 0 0 0.5rem;
        }
        .how-we-judge-body ul {
          margin: 0 0 0.75rem 1.25rem;
          font-size: var(--dg-text-sm);
          color: var(--dg-text-primary);
          line-height: 1.6;
        }
        .how-we-judge-body code {
          font-family: var(--dg-font-mono);
          font-size: 0.8em;
          background: var(--dg-surface-raised);
          padding: 0.1em 0.3em;
          border-radius: 3px;
          color: var(--dg-accent);
        }
        .how-judge-table {
          width: 100%;
          border-collapse: collapse;
          font-size: var(--dg-text-sm);
          margin-bottom: 0.75rem;
        }
        .how-judge-table th {
          text-align: left;
          padding: 0.4rem 0.6rem;
          border-bottom: 1px solid var(--dg-border);
          color: var(--dg-text-muted);
          font-weight: 600;
        }
        .how-judge-table td {
          padding: 0.4rem 0.6rem;
          border-bottom: 1px solid var(--dg-border);
          color: var(--dg-text-primary);
        }
        .how-judge-table tr:last-child td { border-bottom: none; }
        .how-judge-note {
          color: var(--dg-text-muted) !important;
          font-style: italic;
          margin-top: 1rem !important;
          border-top: 1px solid var(--dg-border);
          padding-top: 0.75rem;
        }
      `}</style>
    </div>
  );
}
