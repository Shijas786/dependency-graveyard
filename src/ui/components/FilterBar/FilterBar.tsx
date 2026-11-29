// src/ui/components/FilterBar/FilterBar.tsx
// Sort controls and view toggle.

import './FilterBar.css';

export type SortKey = 'threat' | 'name-asc' | 'name-desc' | 'downloads';

interface FilterBarProps {
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  view: 'scene' | 'table';
  onViewChange: (view: 'scene' | 'table') => void;
  totalShown: number;
  totalAll: number;
}

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'threat', label: 'Threat ↑' },
  { value: 'name-asc', label: 'Name A→Z' },
  { value: 'name-desc', label: 'Name Z→A' },
  { value: 'downloads', label: 'Downloads ↓' },
];

export function FilterBar({
  sortKey,
  onSortChange,
  view,
  onViewChange,
  totalShown,
  totalAll,
}: FilterBarProps) {
  return (
    <div className="filter-bar" role="toolbar" aria-label="Sort and view controls">
      <div className="filter-bar-left">
        <label className="filter-bar-label" htmlFor="sort-select">Sort:</label>
        <select
          id="sort-select"
          className="filter-bar-select"
          value={sortKey}
          onChange={e => onSortChange(e.target.value as SortKey)}
          aria-label="Sort packages"
        >
          {SORT_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <span className="filter-bar-count" aria-live="polite">
          {totalShown === totalAll
            ? `${totalAll} package${totalAll !== 1 ? 's' : ''}`
            : `${totalShown} of ${totalAll}`}
        </span>
      </div>

      <div className="filter-bar-right">
        <div className="view-toggle" role="group" aria-label="View mode">
          <button
            className={`view-toggle-btn ${view === 'scene' ? 'view-toggle-btn--active' : ''}`}
            aria-pressed={view === 'scene'}
            onClick={() => onViewChange('scene')}
            title="Graveyard scene"
            aria-label="Graveyard scene view"
          >
            🪦 Scene
          </button>
          <button
            className={`view-toggle-btn ${view === 'table' ? 'view-toggle-btn--active' : ''}`}
            aria-pressed={view === 'table'}
            onClick={() => onViewChange('table')}
            title="Table view"
            aria-label="Table view"
          >
            📋 Table
          </button>
        </div>
      </div>
    </div>
  );
}
