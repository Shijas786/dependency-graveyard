// src/ui/components/TableView/TableView.tsx
// Accessible table view — same packages and status as the graveyard scene.

import type { Creature } from '../../../core/types.ts';
import './TableView.css';

interface TableViewProps {
  creatures: Creature[];
  onCreatureClick: (creature: Creature) => void;
}

const KIND_ICON: Record<string, string> = {
  zombie: '🧟', vampire: '🧛', tombstone: '🪦', ghost: '👻', lantern: '🏮', unknown: '❓',
};

function formatDate(d: Date | null): string {
  if (!d) return '—';
  return d.toISOString().split('T')[0]!;
}

function formatDl(n: number | null): string {
  if (n == null) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function TableView({ creatures, onCreatureClick }: TableViewProps) {
  if (creatures.length === 0) {
    return (
      <div className="table-view-empty">
        No packages match the current filter.
      </div>
    );
  }

  return (
    <div className="table-view-wrap">
      <table className="table-view" role="table" aria-label="Dependency health table">
        <thead>
          <tr>
            <th scope="col">Package</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col">Downloads/wk</th>
            <th scope="col">Latest</th>
            <th scope="col">Majors Behind</th>
          </tr>
        </thead>
        <tbody>
          {creatures.map(creature => {
            const kind = creature.classification.primaryKind;
            return (
              <tr
                key={creature.name}
                className={`table-row table-row--${kind}`}
                onClick={() => onCreatureClick(creature)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onCreatureClick(creature);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Open autopsy for ${creature.name}`}
              >
                <td className="table-cell table-cell--name">
                  <span className="table-pkg-name">{creature.name}</span>
                  <span className="table-pkg-version">@{creature.installedVersion}</span>
                  {creature.isDev && <span className="table-dev-badge">dev</span>}
                </td>
                <td className="table-cell">
                  <span className={`table-kind-badge table-kind-badge--${kind}`}>
                    {KIND_ICON[kind]} {kind}
                  </span>
                </td>
                <td className="table-cell table-cell--status">
                  {kind === 'zombie' && <span className="table-status-text status-zombie">Deprecated</span>}
                  {kind === 'vampire' && (
                    <span className={`table-status-text status-vampire--${creature.classification.topSeverity ?? 'low'}`}>
                      {creature.cves.length} CVE{creature.cves.length !== 1 ? 's' : ''} ({creature.classification.topSeverity})
                    </span>
                  )}
                  {kind === 'tombstone' && (
                    <span className="table-status-text status-tombstone">
                      Dead since {creature.lastPublishDate?.getFullYear() ?? '?'}
                    </span>
                  )}
                  {kind === 'ghost' && (
                    <span className="table-status-text status-ghost">
                      {creature.classification.majorsBehind} major{creature.classification.majorsBehind !== 1 ? 's' : ''} behind
                    </span>
                  )}
                  {kind === 'lantern' && <span className="table-status-text status-lantern">Healthy</span>}
                  {kind === 'unknown' && <span className="table-status-text status-unknown">Data unavailable</span>}
                </td>
                <td className="table-cell table-cell--num">{formatDl(creature.weeklyDownloads)}</td>
                <td className="table-cell table-cell--num">
                  <code className="table-version">{creature.latestVersion}</code>
                </td>
                <td className="table-cell table-cell--num">
                  {kind === 'ghost' || creature.classification.majorsBehind > 0
                    ? creature.classification.majorsBehind
                    : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
