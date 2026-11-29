// src/ui/components/RitualsTray.tsx
// Persistent tray listing all applied resurrection rituals.
// Provides copy-all, download patched package.json, and undo-per-ritual.

import type { AppliedRitual } from '../../core/rituals.ts';
import { patchedManifest } from '../../core/rituals.ts';

interface RitualsTrayProps {
  rituals: AppliedRitual[];
  originalJson: string | null;
  onUndo: (packageName: string) => void;
  onUndoAll: () => void;
}

export function RitualsTray({ rituals, originalJson, onUndo, onUndoAll }: RitualsTrayProps) {
  if (rituals.length === 0) return null;

  async function copyAll() {
    const commands = rituals.map(r => r.npmCommand).join('\n');
    await navigator.clipboard.writeText(commands);
  }

  function downloadPatched() {
    const json = patchedManifest(originalJson ?? '{}', rituals);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'package.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rituals-tray" role="region" aria-label="Rituals performed">
      <div className="rituals-tray-header">
        <span className="rituals-tray-title">
          ⚗️ Rituals performed <span className="rituals-count">{rituals.length}</span>
        </span>
        <div className="rituals-tray-actions">
          <button className="rituals-action-btn" onClick={copyAll} aria-label="Copy all npm commands">
            Copy all
          </button>
          <button className="rituals-action-btn" onClick={downloadPatched} aria-label="Download patched package.json">
            Download package.json
          </button>
          <button className="rituals-action-btn rituals-action-btn--danger" onClick={onUndoAll} aria-label="Undo all rituals">
            Undo all
          </button>
        </div>
      </div>

      <ul className="rituals-list">
        {rituals.map(ritual => (
          <li key={ritual.packageName} className="ritual-item">
            <code className="ritual-item-cmd">{ritual.npmCommand}</code>
            <button
              className="ritual-undo-btn"
              onClick={() => onUndo(ritual.packageName)}
              aria-label={`Undo ritual for ${ritual.packageName}`}
            >
              ↩ Undo
            </button>
          </li>
        ))}
      </ul>

      <style>{`
        .rituals-tray {
          background: var(--dg-surface-raised);
          border: 1px solid var(--dg-accent);
          border-radius: 10px;
          padding: 0.9rem 1rem;
          margin-top: 1rem;
        }
        .rituals-tray-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 0.75rem;
        }
        .rituals-tray-title {
          font-size: var(--dg-text-sm);
          font-weight: 600;
          color: var(--dg-accent);
        }
        .rituals-count {
          background: var(--dg-accent);
          color: var(--dg-text-primary);
          border-radius: 10px;
          padding: 0 6px;
          font-size: var(--dg-text-xs);
          font-weight: 700;
        }
        .rituals-tray-actions {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
        }
        .rituals-action-btn {
          padding: 0.3rem 0.6rem;
          background: var(--dg-surface);
          border: 1px solid var(--dg-border);
          border-radius: 6px;
          color: var(--dg-text-muted);
          font-size: var(--dg-text-xs);
          cursor: pointer;
          font-family: var(--dg-font-ui);
          transition: all var(--dg-duration-fast);
        }
        .rituals-action-btn:hover, .rituals-action-btn:focus {
          border-color: var(--dg-accent);
          color: var(--dg-accent);
          outline: 2px solid var(--dg-accent);
        }
        .rituals-action-btn--danger:hover, .rituals-action-btn--danger:focus {
          border-color: var(--dg-danger);
          color: var(--dg-danger);
          outline-color: var(--dg-danger);
        }
        .rituals-list {
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }
        .ritual-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          background: var(--dg-surface);
          border: 1px solid var(--dg-border);
          border-radius: 6px;
          padding: 0.4rem 0.75rem;
        }
        .ritual-item-cmd {
          font-family: var(--dg-font-mono);
          font-size: var(--dg-text-xs);
          color: var(--dg-text-primary);
          flex: 1;
          word-break: break-all;
        }
        .ritual-undo-btn {
          background: none;
          border: none;
          color: var(--dg-text-muted);
          font-size: var(--dg-text-xs);
          cursor: pointer;
          padding: 0.2rem 0.4rem;
          border-radius: 4px;
          flex-shrink: 0;
          font-family: var(--dg-font-ui);
        }
        .ritual-undo-btn:hover, .ritual-undo-btn:focus {
          color: var(--dg-danger);
          outline: 2px solid var(--dg-danger);
        }
      `}</style>
    </div>
  );
}
