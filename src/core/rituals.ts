// src/core/rituals.ts
// Resurrection ritual logic — pure functions for what-if overlay.
// No DOM, no React, no fetch globals.

import type { Creature } from './types.ts';

/** A single applied resurrection ritual */
export interface AppliedRitual {
  packageName: string;
  npmCommand: string;    // e.g. "npm install date-fns"
  patchedVersion: string; // version applied (e.g. "latest")
  replacementName?: string; // when the ritual swaps in a different package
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
    const { packageName, patchedVersion, replacementName } = ritual;
    // A replacement ritual swaps the dependency itself: the old package must
    // leave the manifest and the replacement enters with the patched version.
    const installName = replacementName && replacementName !== packageName
      ? replacementName
      : packageName;

    // A package declared in both sections must be replaced in both — patching
    // only dependencies would leave the old package installed in development.
    // When the replacement already exists anywhere in the manifest, reuse its
    // pin so the two sections never drift to different versions.
    // Pin reuse applies only to replacement rituals: for a same-name upgrade
    // the "existing pin" would be the very version we're replacing.
    const existingPin = installName === packageName
      ? null
      : (() => {
          for (const obj of [manifest['dependencies'], manifest['devDependencies']]) {
            if (obj != null && typeof obj === 'object' && !Array.isArray(obj)) {
              const pin = (obj as Record<string, string>)[installName];
              // Only reuse registry-style pins. A file:/git/workspace spec
              // (a local fixture) must never be copied into the manifest as
              // if it were the recommended registry package.
              if (typeof pin === 'string' && !pin.includes(':')) return pin;
            }
          }
          return null;
        })();
    const versionToWrite = existingPin ?? patchedVersion;
    const patchWith = (obj: unknown): boolean => {
      if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return false;
      const depsObj = obj as Record<string, string>;
      if (!(packageName in depsObj)) return false;
      delete depsObj[packageName];
      if (!(installName in depsObj)) {
        depsObj[installName] = versionToWrite;
      }
      return true;
    };
    patchWith(manifest['dependencies']);
    patchWith(manifest['devDependencies']);
  }

  return JSON.stringify(manifest, null, 2);
}
