// src/ui/components/App.tsx
// Composes the full Dependency Graveyard UI:
//   • Night-graveyard hero landing (empty state)
//   • Header with Mort mascot and sound toggle
//   • InputPanel with 3 one-click samples
//   • Streaming scan with Mort digging loader
//   • Moon-phase score gauge + verdict + creature-count filter chips (ScoreDisplay)
//   • Graveyard scene / TableView toggle
//   • AutopsyModal with "Perform the ritual" + transformation animation
//   • RitualsTray
//   • HowWeJudge popover
//   • Share URL + death certificate export
//   • Web Audio sound toggle (off by default)

import { useState, useRef, useEffect } from 'react';
import { useScan } from '../hooks/useScan.ts';
import { useShare } from '../hooks/useShare.ts';
import type { Creature, CreatureKind, ShareState } from '../../core/types.ts';
import type { AppliedRitual } from '../../core/rituals.ts';
import { applyRitual, undoAllRituals } from '../../core/rituals.ts';
import { computeScore } from '../../core/score.ts';
import type { SortKey } from './FilterBar/FilterBar.tsx';
import { sortCreatures } from './FilterBar/FilterBar.tsx';

/** djb2 hex hash — enough to detect corrupted share content, not crypto. */
function contentHash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(16);
}


import { Mort } from './Mort.tsx';
import { Hero } from './Hero.tsx';
import { InputPanel } from './InputPanel/InputPanel.tsx';
import { Graveyard } from './Graveyard/Graveyard.tsx';
import { TableView } from './TableView/TableView.tsx';
import { FilterBar } from './FilterBar/FilterBar.tsx';
import { AutopsyModal } from './AutopsyModal/AutopsyModal.tsx';
import { RitualsTray } from './RitualsTray.tsx';
import { HowWeJudge } from './HowWeJudge.tsx';

import { generateDeathCertificate } from '../../core/report.ts';
import {
  setSoundEnabled,
  setHauntingLevel,
  playShovelThud,
  playCreak,
  playRitualShimmer,
} from '../sound.ts';

import legacyJson from '../../data/samples/legacy.json';
import midageJson from '../../data/samples/midage.json';
import modernJson from '../../data/samples/modern.json';

import '../styles/app.css';

const SAMPLES = {
  legacy: legacyJson,
  midage: midageJson,
  modern: modernJson,
};

export default function App() {
  const scan = useScan();

  // View state
  const [view, setView] = useState<'scene' | 'table'>('scene');
  const [activeFilter, setActiveFilter] = useState<CreatureKind | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('threat');

  // Autopsy modal
  const [autopsyCreature, setAutopsyCreature] = useState<Creature | null>(null);
  const autopsyTriggerRef = useRef<Element | null>(null);

  // Rituals (what-if overlay)
  const [appliedRituals, setAppliedRituals] = useState<AppliedRitual[]>([]);
  const [ritualCreatures, setRitualCreatures] = useState<Creature[]>([]);
  const originalCreaturesRef = useRef<Creature[]>([]);

  // HowWeJudge popover
  const [judgeOpen, setJudgeOpen] = useState(false);

  // Sound toggle
  const [soundOn, setSoundOn] = useState(false);

  // Track creature count for shovel thud
  const prevCountRef = useRef(0);

  // Share URL
  const { saveShare } = useShare((state: ShareState) => {
    if (state.mode === 'github' && state.githubUrl) {
      void restoreGithubScan(state.githubUrl);
    } else if (state.mode === 'content' && state.compressedContent) {
      scan.scan(state.compressedContent);
    }
  });

  // A GitHub share link is restored by fetching the repo's package.json
  // again — the link must reproduce the scan without any manual input.
  async function restoreGithubScan(url: string) {
    try {
      const { fetchGithubPackageJson } = await import('../../core/github.ts');
      const result = await fetchGithubPackageJson(url, (u, init) => fetch(u, init));
      if (result.ok) {
        scan.scan(result.value);
      }
    } catch {
      // Network failure on restore — leave the app idle
    }
  }

  // Sync score with ambient sound level
  const displayScore = appliedRituals.length > 0 ? computeScore(ritualCreatures) : scan.score;
  useEffect(() => {
    setHauntingLevel(displayScore);
  }, [displayScore]);

  // Shovel thud when new creatures stream in
  useEffect(() => {
    const current = scan.creatures.length;
    if (current > prevCountRef.current) {
      playShovelThud();
    }
    prevCountRef.current = current;
  }, [scan.creatures.length]);

  // Keep original creatures reference for undo
  useEffect(() => {
    if (scan.status === 'done') {
      originalCreaturesRef.current = scan.creatures;
      setRitualCreatures(scan.creatures);
      setAppliedRituals([]);
    }
  }, [scan.status, scan.creatures]);

  // The creatures displayed (what-if overlay if rituals applied)
  const displayCreatures = appliedRituals.length > 0 ? ritualCreatures : scan.creatures;

  // Sort + filter
  const sorted = sortCreatures(displayCreatures, sortKey);
  const filtered = activeFilter === 'all'
    ? sorted
    : sorted.filter(c => c.classification.primaryKind === activeFilter);

  function handleScan(json: string) {
    setAppliedRituals([]);
    setRitualCreatures([]);
    setActiveFilter('all');
    scan.scan(json);
    // Save to URL fragment — raw JSON; encodeShareState does the base64url
    saveShare({ mode: 'content', contentHash: contentHash(json), compressedContent: json });
  }

  function handleGithubScan(url: string, json: string) {
    setAppliedRituals([]);
    setRitualCreatures([]);
    setActiveFilter('all');
    scan.scan(json);
    saveShare({ mode: 'github', githubUrl: url });
  }

  function handleSample(id: 'legacy' | 'midage' | 'modern') {
    const json = JSON.stringify(SAMPLES[id], null, 2);
    handleScan(json);
  }

  function openAutopsy(creature: Creature) {
    // Remember which element triggered it for focus-return
    autopsyTriggerRef.current = document.activeElement;
    setAutopsyCreature(creature);
    playCreak();
  }

  function closeAutopsy() {
    setAutopsyCreature(null);
    // Return focus to trigger
    if (autopsyTriggerRef.current instanceof HTMLElement) {
      autopsyTriggerRef.current.focus();
    }
  }

  function handleRitual(ritual: AppliedRitual) {
    const newRituals = [...appliedRituals, ritual];
    setAppliedRituals(newRituals);
    const updated = applyRitual(
      appliedRituals.length > 0 ? ritualCreatures : scan.creatures,
      ritual
    );
    setRitualCreatures(updated);
    playRitualShimmer();
    closeAutopsy();
  }

  function handleUndoRitual(packageName: string) {
    const newRituals = appliedRituals.filter(r => r.packageName !== packageName);
    setAppliedRituals(newRituals);
    if (newRituals.length === 0) {
      setRitualCreatures(originalCreaturesRef.current);
    } else {
      // Re-apply remaining rituals from scratch
      let creatures = originalCreaturesRef.current;
      for (const r of newRituals) {
        creatures = applyRitual(creatures, r);
      }
      setRitualCreatures(creatures);
    }
  }

  function handleUndoAll() {
    setAppliedRituals([]);
    setRitualCreatures(undoAllRituals(originalCreaturesRef.current, []));
  }

  function handleExportCertificate() {
    const md = generateDeathCertificate({
      creatures: displayCreatures,
      hauntingScore: displayScore,
      scannedAt: new Date(),
      totalPackages: displayCreatures.length,
      unknownCount: displayCreatures.filter(c => c.classification.primaryKind === 'unknown').length,
    });
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'death-certificate.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  }

  const isScanning = scan.status === 'scanning';
  const hasDone = scan.status === 'done';
  const hasError = scan.status === 'error';

  return (
    <div className="app-root">
      {/* Header */}
      <header className="app-header" role="banner">
        <div className="app-header-left">
          <Mort score={displayScore} mode={isScanning ? 'digging' : 'idle'} size={44} />
          <div className="app-header-brand">
            <span className="app-header-title">Dependency Graveyard</span>
            <span className="app-header-tagline">npm health, made visceral</span>
          </div>
        </div>
        <div className="app-header-right">
          {hasDone && (
            <button
              className="app-header-btn"
              onClick={handleExportCertificate}
              aria-label="Export death certificate as Markdown"
              title="Export death certificate"
            >
              📜 Export
            </button>
          )}
          <button
            className={`app-header-btn app-header-sound-btn ${soundOn ? 'app-header-sound-btn--on' : ''}`}
            onClick={toggleSound}
            aria-label={soundOn ? 'Disable ambient sound' : 'Enable ambient sound'}
            aria-pressed={soundOn}
            title={soundOn ? 'Sound: on' : 'Sound: off'}
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="app-main" id="main-content">
        {/* Hero — only shown in idle/empty state */}
        {scan.status === 'idle' && (
          <Hero onSample={handleSample} isScanning={false} />
        )}

        {/* Input panel */}
        <div className={`app-input-wrap ${hasDone ? 'app-input-wrap--compact' : ''}`}>
          <InputPanel
            onScan={handleScan}
            onGithubScan={handleGithubScan}
            isScanning={isScanning}
          />
        </div>

        {/* Error state */}
        {hasError && scan.errorMessage && (
          <div className="app-error-banner" role="alert">
            <span className="app-error-icon" aria-hidden="true">💀</span>
            <div>
              <strong>Exhumation failed:</strong> {scan.errorMessage}
            </div>
            <button className="app-error-retry" onClick={scan.reset} aria-label="Try again">
              Try again
            </button>
          </div>
        )}

        {/* Loading state */}
        {isScanning && scan.progress && (
          <div className="app-loading" role="status" aria-live="polite">
            <Mort score={0} mode="digging" size={72} label="Mort is digging up your dependencies…" />
            <div className="app-loading-text">
              <strong>Exhuming {scan.progress.current} / {scan.progress.total}</strong>
              <span className="app-loading-pkg">{scan.progress.currentPackage}</span>
            </div>
          </div>
        )}

        {/* Results */}
        {(hasDone || (isScanning && scan.creatures.length > 0)) && (
          <div className="app-results">
            {/* FilterBar */}
            <FilterBar
              sortKey={sortKey}
              onSortChange={setSortKey}
              view={view}
              onViewChange={setView}
              totalShown={filtered.length}
              totalAll={displayCreatures.length}
            />

            {/* What-if overlay banner */}
            {appliedRituals.length > 0 && (
              <div className="app-whatif-banner" role="status" aria-live="polite">
                <span>🧪 What-if overlay active — score reflects {appliedRituals.length} ritual{appliedRituals.length !== 1 ? 's' : ''} applied</span>
              </div>
            )}

            {/* Scene or Table */}
            {view === 'scene' ? (
              <Graveyard
                creatures={filtered}
                score={displayScore}
                activeFilter={activeFilter}
                onFilterChange={setActiveFilter}
                onCreatureClick={openAutopsy}
                onInfoClick={() => setJudgeOpen(true)}
                ritualCreatures={new Set(appliedRituals.map(r => r.packageName))}
              />
            ) : (
              <TableView
                creatures={filtered}
                onCreatureClick={openAutopsy}
              />
            )}

            {/* Warnings for skipped/failed packages */}
            {scan.errors.length > 0 && (
              <details className="app-warnings">
                <summary className="app-warnings-summary">
                  ⚠️ {scan.errors.length} package{scan.errors.length !== 1 ? 's' : ''} with warnings
                </summary>
                <ul className="app-warnings-list">
                  {scan.errors.map((e, i) => (
                    <li key={i}>
                      {e.packageName && <code>{e.packageName}</code>}: {e.message}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {/* Rituals tray */}
            <RitualsTray
              rituals={appliedRituals}
              originalJson={scan.rawJson}
              onUndo={handleUndoRitual}
              onUndoAll={handleUndoAll}
            />
          </div>
        )}
      </main>

      {/* Autopsy modal */}
      <AutopsyModal
        creature={autopsyCreature}
        onClose={closeAutopsy}
        onRitual={handleRitual}
        appliedRituals={new Set(appliedRituals.map(r => r.packageName))}
      />

      {/* HowWeJudge popover */}
      <HowWeJudge isOpen={judgeOpen} onClose={() => setJudgeOpen(false)} />
    </div>
  );
}
