// src/core/classify.ts
// Creature classification logic.
// Pure functions — no DOM, no React, no fetch globals.

import type {
  PackageFacts,
  Classification,
  Creature,
  CreatureKind,
  CveSeverity,
  AppError,
  Result,
} from './types.ts';

/** 3 years in milliseconds — using calendar arithmetic via Date.setFullYear */
const DEAD_THRESHOLD_YEARS = 3;

/**
 * Returns true if `date` is at least DEAD_THRESHOLD_YEARS calendar years
 * before `now`. Uses setFullYear so the boundary is exact (day-granularity)
 * regardless of leap years — avoids the ±1-day error from 365.25 × ms.
 */
function isOlderThanThreshold(date: Date, now: Date): boolean {
  const threshold = new Date(now);
  threshold.setFullYear(threshold.getFullYear() - DEAD_THRESHOLD_YEARS);
  return date <= threshold;
}

/** Ghost threshold: package must be this many majors behind to be a ghost */
const GHOST_MAJORS_THRESHOLD = 2;

/**
 * Returns the top (highest) severity from a list of severities.
 * Order: critical > high > medium > low
 */
function topSeverity(severities: CveSeverity[]): CveSeverity {
  if (severities.includes('critical')) return 'critical';
  if (severities.includes('high')) return 'high';
  if (severities.includes('medium')) return 'medium';
  return 'low';
}

/**
 * Pure function: given PackageFacts, returns a Classification.
 * Always returns exactly one primaryKind (never 'unknown').
 * Applies display priority: Zombie > Vampire > Tombstone > Ghost > Lantern.
 * All matched conditions are stored for autopsy display.
 */
export function classifyPackage(facts: PackageFacts, now = new Date()): Classification {
  const matchedConditions: Array<{ kind: CreatureKind; detail: string }> = [];

  // --- Zombie: deprecated field set ---
  const isZombie = facts.deprecationMessage !== null && facts.deprecationMessage !== '';
  if (isZombie) {
    matchedConditions.push({
      kind: 'zombie',
      detail: `Deprecated: ${facts.deprecationMessage}`,
    });
  }

  // --- Vampire: has CVEs ---
  const isVampire = facts.cves.length > 0;
  let vampireTopSeverity: CveSeverity | null = null;
  if (isVampire) {
    vampireTopSeverity = topSeverity(facts.cves.map(c => c.severity));
    matchedConditions.push({
      kind: 'vampire',
      detail: `${facts.cves.length} CVE(s), highest severity: ${vampireTopSeverity}`,
    });
  }

  // --- Tombstone: no npm release for >= 3 years ---
  const isTombstone = isOlderThanThreshold(facts.lastPublishDate, now);
  if (isTombstone) {
    const year = facts.lastPublishDate.getFullYear();
    const ageYears = now.getFullYear() - year;
    matchedConditions.push({
      kind: 'tombstone',
      detail: `Last seen ${year} — no release in ~${ageYears} years`,
    });
  }

  // --- Ghost: installed major >= 2 behind latest ---
  const isGhost = facts.majorsBehind >= GHOST_MAJORS_THRESHOLD;
  if (isGhost) {
    matchedConditions.push({
      kind: 'ghost',
      detail: `${facts.majorsBehind} major version(s) behind latest (v${facts.installedVersion} installed, v${facts.latestVersion} latest)`,
    });
  }

  // --- Determine primary kind by display priority ---
  let primaryKind: CreatureKind;
  if (isZombie) {
    primaryKind = 'zombie';
  } else if (isVampire) {
    primaryKind = 'vampire';
  } else if (isTombstone) {
    primaryKind = 'tombstone';
  } else if (isGhost) {
    primaryKind = 'ghost';
  } else {
    primaryKind = 'lantern';
  }

  return {
    primaryKind,
    matchedConditions,
    majorsBehind: facts.majorsBehind,
    topSeverity: vampireTopSeverity,
  };
}

/**
 * Classify all packages from a scan.
 * Unknown packages (failed fetches) pass through with primaryKind='unknown'.
 */
export function classifyAll(
  factsMap: Map<string, Result<PackageFacts, AppError>>,
  isDev: Map<string, boolean>,
  now = new Date()
): Creature[] {
  const creatures: Creature[] = [];

  for (const [name, result] of factsMap.entries()) {
    const devFlag = isDev.get(name) ?? false;

    if (!result.ok) {
      // Unknown creature for failed fetch
      creatures.push({
        name,
        installedVersion: 'unknown',
        latestVersion: 'unknown',
        lastPublishDate: null,
        weeklyDownloads: null,
        deprecationMessage: null,
        cves: [],
        classification: {
          primaryKind: 'unknown',
          matchedConditions: [],
          majorsBehind: 0,
          topSeverity: null,
        },
        fetchError: result.error.message,
        isDev: devFlag,
      });
      continue;
    }

    const facts = result.value;
    const classification = classifyPackage(facts, now);

    creatures.push({
      name,
      installedVersion: facts.installedVersion,
      latestVersion: facts.latestVersion,
      lastPublishDate: facts.lastPublishDate,
      weeklyDownloads: facts.weeklyDownloads,
      deprecationMessage: facts.deprecationMessage,
      cves: facts.cves,
      classification,
      fetchError: null,
      isDev: devFlag,
    });
  }

  return creatures;
}
