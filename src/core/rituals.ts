// src/core/rituals.ts
// Resurrection ritual logic — pure functions for what-if overlay.
// No DOM, no React, no fetch globals.

import type { Creature } from './types.ts';

/** A single applied resurrection ritual */
export interface AppliedRitual {
  packageName: string;
  npmCommand: string;    // e.g. "npm install date-fns"
  patchedVersion: string; // version applied (e.g. "latest")
}

/**
 * Apply a ritual to a list of creatures.
 * Re-classifies the target package as a Lantern for scoring purposes.
 * Returns a new Creature[] — the original array is never mutated.
 */
export function applyRitual(creatures: Creature[], ritual: AppliedRitual): Creature[] {
  return creatures.map(creature => {
    if (creature.name !== ritual.packageName) return creature;
    // Re-classify as Lantern (healthy) for what-if purposes
    return {
      ...creature,
      classification: {
        ...creature.classification,
        primaryKind: 'lantern',
        matchedConditions: [
          ...creature.classification.matchedConditions,
          {
            kind: 'lantern' as const,
            detail: `Ritual performed: ${ritual.npmCommand}`,
          },
        ],
      },
    };
  });
}

/**
 * Undo all rituals — returns the original creatures unchanged.
 * The original array is never mutated; we just return it.
 */
export function undoAllRituals(original: Creature[], _rituals: AppliedRitual[]): Creature[] {
  return original;
}

/**
 * Generate a patched package.json text with all rituals applied.
 * Replaces the version spec of each ritualised package with the patchedVersion.
 * Returns the original JSON unchanged on parse failure.
 */
export function patchedManifest(originalJson: string, rituals: AppliedRitual[]): string {
  if (rituals.length === 0) return originalJson;

  let parsed: unknown;
  try {
    parsed = JSON.parse(originalJson);
  } catch {
    return originalJson;
  }

  if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return originalJson;
  }

  // Deep clone to avoid mutating the original parse result
  const manifest = JSON.parse(JSON.stringify(parsed)) as Record<string, unknown>;

  for (const ritual of rituals) {
    const { packageName, patchedVersion } = ritual;
    // Try dependencies first, then devDependencies
    const deps = manifest['dependencies'];
    if (deps != null && typeof deps === 'object' && !Array.isArray(deps)) {
      const depsObj = deps as Record<string, string>;
      if (packageName in depsObj) {
        depsObj[packageName] = patchedVersion;
        continue;
      }
    }
    const devDeps = manifest['devDependencies'];
    if (devDeps != null && typeof devDeps === 'object' && !Array.isArray(devDeps)) {
      const devDepsObj = devDeps as Record<string, string>;
      if (packageName in devDepsObj) {
        devDepsObj[packageName] = patchedVersion;
      }
    }
  }

  return JSON.stringify(manifest, null, 2);
}
