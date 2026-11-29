// src/core/__tests__/rituals.test.ts
// Unit + fast-check property-based tests for src/core/rituals.ts

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { applyRitual, undoAllRituals, patchedManifest, type AppliedRitual } from '../rituals.ts';
import { computeScore } from '../score.ts';
import type { Creature, Classification } from '../types.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLantern(name: string): Creature {
  return {
    name,
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    lastPublishDate: new Date(),
    weeklyDownloads: 1000,
    deprecationMessage: null,
    cves: [],
    classification: {
      primaryKind: 'lantern',
      matchedConditions: [],
      majorsBehind: 0,
      topSeverity: null,
    },
    fetchError: null,
    isDev: false,
  };
}

function makeZombie(name: string): Creature {
  return {
    name,
    installedVersion: '1.0.0',
    latestVersion: '2.0.0',
    lastPublishDate: new Date(),
    weeklyDownloads: 500,
    deprecationMessage: 'Use something-else instead',
    cves: [],
    classification: {
      primaryKind: 'zombie',
      matchedConditions: [{ kind: 'zombie', detail: 'Deprecated: Use something-else instead' }],
      majorsBehind: 1,
      topSeverity: null,
    },
    fetchError: null,
    isDev: false,
  };
}

function makeTombstone(name: string): Creature {
  return {
    name,
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    lastPublishDate: new Date('2018-01-01'),
    weeklyDownloads: 100,
    deprecationMessage: null,
    cves: [],
    classification: {
      primaryKind: 'tombstone',
      matchedConditions: [{ kind: 'tombstone', detail: 'Last seen 2018 — no release in ~6 years' }],
      majorsBehind: 0,
      topSeverity: null,
    },
    fetchError: null,
    isDev: false,
  };
}

// ---------------------------------------------------------------------------
// Unit tests
// ---------------------------------------------------------------------------

describe('applyRitual', () => {
  it('re-classifies the target creature as lantern', () => {
    const zombie = makeZombie('old-pkg');
    const ritual: AppliedRitual = {
      packageName: 'old-pkg',
      npmCommand: 'npm install new-pkg',
      patchedVersion: 'latest',
    };
    const result = applyRitual([zombie], ritual);
    expect(result[0]!.classification.primaryKind).toBe('lantern');
  });

  it('leaves other creatures unchanged', () => {
    const zombie = makeZombie('old-pkg');
    const lantern = makeLantern('healthy-pkg');
    const ritual: AppliedRitual = {
      packageName: 'old-pkg',
      npmCommand: 'npm install new-pkg',
      patchedVersion: 'latest',
    };
    const result = applyRitual([zombie, lantern], ritual);
    expect(result[1]!.classification.primaryKind).toBe('lantern');
    expect(result[1]!.name).toBe('healthy-pkg');
  });

  it('does not mutate the original array', () => {
    const zombie = makeZombie('old-pkg');
    const original = [zombie];
    const ritual: AppliedRitual = {
      packageName: 'old-pkg',
      npmCommand: 'npm install new-pkg',
      patchedVersion: 'latest',
    };
    applyRitual(original, ritual);
    expect(original[0]!.classification.primaryKind).toBe('zombie');
  });

  it('no-ops for non-existent package name', () => {
    const zombie = makeZombie('old-pkg');
    const ritual: AppliedRitual = {
      packageName: 'nonexistent',
      npmCommand: 'npm install x',
      patchedVersion: 'latest',
    };
    const result = applyRitual([zombie], ritual);
    expect(result[0]!.classification.primaryKind).toBe('zombie');
  });
});

describe('undoAllRituals', () => {
  it('returns the original creatures array', () => {
    const original = [makeZombie('pkg-a'), makeLantern('pkg-b')];
    const rituals: AppliedRitual[] = [
      { packageName: 'pkg-a', npmCommand: 'npm install x', patchedVersion: 'latest' },
    ];
    const result = undoAllRituals(original, rituals);
    expect(result).toBe(original); // same reference
  });
});

describe('patchedManifest', () => {
  const originalJson = JSON.stringify({
    name: 'my-app',
    dependencies: { 'old-pkg': '^1.0.0', 'keep-pkg': '^2.0.0' },
    devDependencies: { 'dev-pkg': '^3.0.0' },
  });

  it('patches a dependency version', () => {
    const rituals: AppliedRitual[] = [
      { packageName: 'old-pkg', npmCommand: 'npm install new-pkg', patchedVersion: 'latest' },
    ];
    const patched = JSON.parse(patchedManifest(originalJson, rituals)) as Record<string, unknown>;
    const deps = patched['dependencies'] as Record<string, string>;
    expect(deps['old-pkg']).toBe('latest');
    expect(deps['keep-pkg']).toBe('^2.0.0'); // unchanged
  });

  it('patches a devDependency version', () => {
    const rituals: AppliedRitual[] = [
      { packageName: 'dev-pkg', npmCommand: 'npm install dev-pkg@latest', patchedVersion: 'latest' },
    ];
    const patched = JSON.parse(patchedManifest(originalJson, rituals)) as Record<string, unknown>;
    const devDeps = patched['devDependencies'] as Record<string, string>;
    expect(devDeps['dev-pkg']).toBe('latest');
  });

  it('returns original JSON unchanged for 0 rituals', () => {
    expect(patchedManifest(originalJson, [])).toBe(originalJson);
  });

  it('returns original on invalid JSON', () => {
    expect(patchedManifest('not json', [
      { packageName: 'x', npmCommand: 'npm install x', patchedVersion: 'latest' },
    ])).toBe('not json');
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Create an arbitrary creature with a specified kind */
function arbitraryCreatureKind(kind: Classification['primaryKind']): fc.Arbitrary<Creature> {
  return fc.record({
    name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-z][a-z0-9-]*$/.test(s)),
  }).map(({ name }) => {
    const creature = kind === 'zombie' ? makeZombie(name)
      : kind === 'tombstone' ? makeTombstone(name)
      : makeLantern(name);
    return { ...creature, classification: { ...creature.classification, primaryKind: kind } };
  });
}

describe('property: applying a ritual never increases the score', () => {
  it('holds for 100 random inputs', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            arbitraryCreatureKind('zombie'),
            arbitraryCreatureKind('tombstone'),
            arbitraryCreatureKind('lantern'),
          ),
          { minLength: 1, maxLength: 10 }
        ),
        (creatures) => {
          // Ensure unique names
          const unique = creatures.filter((c, i, arr) => arr.findIndex(x => x.name === c.name) === i);
          if (unique.length === 0) return true;

          const scoreBefore = computeScore(unique);

          // Pick the first non-lantern for the ritual (or just the first)
          const target = unique.find(c => c.classification.primaryKind !== 'lantern') ?? unique[0]!;
          const ritual: AppliedRitual = {
            packageName: target.name,
            npmCommand: `npm install ${target.name}@latest`,
            patchedVersion: 'latest',
          };
          const after = applyRitual(unique, ritual);
          const scoreAfter = computeScore(after);

          return scoreAfter <= scoreBefore;
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('property: undoing all rituals restores the original report exactly', () => {
  it('holds for 100 random inputs', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            arbitraryCreatureKind('zombie'),
            arbitraryCreatureKind('tombstone'),
            arbitraryCreatureKind('lantern'),
          ),
          { minLength: 1, maxLength: 10 }
        ),
        (creatures) => {
          const unique = creatures.filter((c, i, arr) => arr.findIndex(x => x.name === c.name) === i);
          if (unique.length === 0) return true;

          // Apply a ritual to every non-lantern
          const rituals: AppliedRitual[] = unique
            .filter(c => c.classification.primaryKind !== 'lantern')
            .map(c => ({
              packageName: c.name,
              npmCommand: `npm install ${c.name}@latest`,
              patchedVersion: 'latest',
            }));

          const restored = undoAllRituals(unique, rituals);
          // Must be reference-equal (undoAllRituals returns original)
          return restored === unique;
        }
      ),
      { numRuns: 100 }
    );
  });
});
