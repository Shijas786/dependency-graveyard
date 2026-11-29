// src/ui/components/AutopsyModal/AutopsyModal.tsx
// Autopsy panel for a single creature with focus trap and resurrection ritual.

import { useEffect, useRef, useCallback } from 'react';
import type { Creature } from '../../../core/types.ts';
import { getSuggestedReplacement } from '../../../core/replacements.ts';
import type { AppliedRitual } from '../../../core/rituals.ts';
import './AutopsyModal.css';

interface AutopsyModalProps {
  creature: Creature | null;
  onClose: () => void;
  onRitual: (ritual: AppliedRitual) => void;
  appliedRituals: Set<string>;
}

function formatDate(d: Date | null): string {
  if (!d) return 'Unknown';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatDownloads(n: number | null): string {
  if (n == null) return 'Unknown';
  return n.toLocaleString();
}

export function AutopsyModal({ creature, onClose, onRitual, appliedRituals }: AutopsyModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const firstFocusRef = useRef<HTMLButtonElement>(null);

  // Focus trap
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialogRef.current) return;

    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }, [onClose]);

  useEffect(() => {
    if (!creature) return;
    document.addEventListener('keydown', handleKeyDown);
    // Focus first element
    setTimeout(() => {
      (firstFocusRef.current ?? closeRef.current)?.focus();
    }, 50);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [creature, handleKeyDown]);

  if (!creature) return null;

  const kind = creature.classification.primaryKind;
  const replacement = getSuggestedReplacement(creature.name);
  // An upgrade ritual is a no-op when the installed version already is the
  // latest release — offering it would mark a dead package "fixed" for free.
  const upgradeIsNoop = creature.installedVersion === creature.latestVersion;
  const ritualCommand = replacement
    ? `npm install ${replacement}`
    : `npm install ${creature.name}@latest`;
  const patchedVersion = replacement ? 'latest' : 'latest';
  const hasRitual =
    !appliedRituals.has(creature.name) &&
    kind !== 'unknown' &&
    kind !== 'lantern' &&
    (replacement != null || !upgradeIsNoop);
  const isApplied = appliedRituals.has(creature.name);

  const kindIcon: Record<string, string> = {
    zombie: '🧟', vampire: '🧛', tombstone: '🪦', ghost: '👻', lantern: '🏮', unknown: '❓',
  };

  async function copyCommand() {
    await navigator.clipboard.writeText(ritualCommand);
  }

  function performRitual() {
    onRitual({
      packageName: creature!.name,
      npmCommand: ritualCommand,
      patchedVersion,
      ...(replacement ? { replacementName: replacement } : {}),
    });
    onClose();
  }

  return (
    <div className="autopsy-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="autopsy-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="autopsy-title"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="autopsy-header">
          <div className="autopsy-title-row">
            <span className="autopsy-kind-icon" aria-hidden="true">{kindIcon[kind] ?? '❓'}</span>
            <h2 id="autopsy-title" className="autopsy-title">
              {creature.name}
              <span className="autopsy-version">@{creature.installedVersion}</span>
            </h2>
          </div>
          <button
            ref={closeRef}
            className="autopsy-close"
            onClick={onClose}
            aria-label="Close autopsy"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="autopsy-body">
          {/* Stats grid */}
          <dl className="autopsy-stats">
            <div className="autopsy-stat">
              <dt>Latest version</dt>
              <dd>{creature.latestVersion}</dd>
            </div>
            <div className="autopsy-stat">
              <dt>Last published</dt>
              <dd>{formatDate(creature.lastPublishDate)}</dd>
            </div>
            <div className="autopsy-stat">
              <dt>Weekly downloads</dt>
              <dd>{formatDownloads(creature.weeklyDownloads)}</dd>
            </div>
            <div className="autopsy-stat">
              <dt>Majors behind</dt>
              <dd>{creature.classification.majorsBehind}</dd>
            </div>
          </dl>

          {/* Deprecation */}
          {creature.deprecationMessage && (
            <div className="autopsy-section autopsy-deprecated">
              <h3>⚠️ Deprecated</h3>
              <p>{creature.deprecationMessage}</p>
            </div>
          )}

          {/* CVEs */}
          {creature.cves.length > 0 && (
            <div className="autopsy-section">
              <h3>🩸 Vulnerabilities ({creature.cves.length})</h3>
              <div className="autopsy-cves">
                {creature.cves.map(cve => (
                  <div key={cve.id} className={`autopsy-cve autopsy-cve--${cve.severity}`}>
                    <div className="cve-header">
                      <span className={`cve-severity cve-severity--${cve.severity}`}>
                        {cve.severity.toUpperCase()}
                      </span>
                      <a
                        href={cve.osvUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cve-id"
                      >
                        {cve.id}
                      </a>
                      {cve.cvssScore != null && (
                        <span className="cve-cvss">CVSS {cve.cvssScore.toFixed(1)}</span>
                      )}
                    </div>
                    <p className="cve-summary">{cve.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All matched conditions */}
          {creature.classification.matchedConditions.length > 1 && (
            <div className="autopsy-section">
              <h3>All matched conditions</h3>
              <ul className="autopsy-conditions">
                {creature.classification.matchedConditions.map((cond, i) => (
                  <li key={i}>
                    <strong>{cond.kind}</strong>: {cond.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Fetch error (unknown) */}
          {kind === 'unknown' && creature.fetchError && (
            <div className="autopsy-section autopsy-error">
              <h3>❓ Data unavailable</h3>
              <p>{creature.fetchError}</p>
            </div>
          )}

          {/* Resurrection ritual */}
          <div className="autopsy-section autopsy-ritual">
            <h3>🕯️ Resurrection ritual</h3>
            {replacement ? (
              <p className="ritual-desc">
                Replace with: <strong>{replacement}</strong>
              </p>
            ) : (
              <p className="ritual-desc">Upgrade to the latest published version.</p>
            )}

            <div className="ritual-command-row">
              <code className="ritual-command">{ritualCommand}</code>
              <button
                ref={firstFocusRef}
                className="ritual-copy-btn"
                onClick={copyCommand}
                aria-label={`Copy npm command: ${ritualCommand}`}
              >
                Copy
              </button>
            </div>

            {isApplied ? (
              <div className="ritual-applied">
                ✅ Ritual performed — score updated in what-if overlay
              </div>
            ) : hasRitual ? (
              <button
                className="ritual-perform-btn"
                onClick={performRitual}
                aria-label={`Perform the resurrection ritual for ${creature.name}`}
              >
                ⚗️ Perform the ritual
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
