// src/core/score.ts
// Haunting score computation (0–100).
// Pure function — no DOM, no React, no fetch globals.

import type { Creature, CveSeverity } from './types.ts';

/** Maximum ghost majors counted toward score */
const GHOST_MAX_MAJORS = 5;
/** Points per ghost major */
const GHOST_POINTS_PER_MAJOR = 2;
/** Maximum points per package (denominator base) */
const MAX_POINTS_PER_PACKAGE = 10;

/**
 * Returns the raw threat weight for a single creature.
 * Unknown creatures return 0 and are excluded from the denominator.
 */
export function threatWeight(creature: Creature): number {
  const kind = creature.classification.primaryKind;

  switch (kind) {
    case 'zombie':
      return 10;
    case 'vampire': {
      const severity: CveSeverity = creature.classification.topSeverity ?? 'low';
      switch (severity) {
        case 'critical': return 10;
        case 'high':     return 8;
        case 'medium':   return 5;
        case 'low':      return 3;
      }
    }
    case 'tombstone':
      return 6;
    case 'ghost': {
      const majors = Math.min(creature.classification.majorsBehind, GHOST_MAX_MAJORS);
      return majors * GHOST_POINTS_PER_MAJOR;
    }
    case 'lantern':
      return 0;
    case 'unknown':
      return 0;
  }
}

/**
 * Compute haunting score from a list of creatures.
 * Always returns an integer in [0, 100].
 * Unknown creatures are excluded from both numerator and denominator.
 *
 * Formula:
 *   nonUnknownCount = count(c where primaryKind ≠ 'unknown')
 *   if nonUnknownCount == 0: score = 0
 *   else:
 *     rawScore = sum(threatWeight(c) for c if not unknown) / (nonUnknownCount × 10) × 100
 *     score = clamp(round(rawScore), 0, 100)
 */
export function computeScore(creatures: Creature[]): number {
  const nonUnknown = creatures.filter(
    c => c.classification.primaryKind !== 'unknown'
  );

  if (nonUnknown.length === 0) return 0;

  const totalWeight = nonUnknown.reduce((sum, c) => sum + threatWeight(c), 0);
  const rawScore = (totalWeight / (nonUnknown.length * MAX_POINTS_PER_PACKAGE)) * 100;
  return Math.max(0, Math.min(100, Math.round(rawScore)));
}
