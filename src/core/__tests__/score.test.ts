import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeScore, threatWeight } from '../score.ts';
import type { Creature, CveSeverity, CreatureKind } from '../types.ts';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function makeCreature(
  kind: CreatureKind,
  opts: {
    topSeverity?: CveSeverity;
    majorsBehind?: number;
  } = {}
): Creature {
  return {
    name: 'test-pkg',
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    lastPublishDate: new Date(),
    weeklyDownloads: null,
    deprecationMessage: null,
    cves: [],
    fetchError: null,
    isDev: false,
    classification: {
      primaryKind: kind,
      matchedConditions: [],
      majorsBehind: opts.majorsBehind ?? 0,
      topSeverity: opts.topSeverity ?? null,
    },
  };
}

// ---------------------------------------------------------------------------
// Unit tests — threatWeight
// ---------------------------------------------------------------------------

describe('threatWeight', () => {
  it('returns 10 for Zombie', () => {
    expect(threatWeight(makeCreature('zombie'))).toBe(10);
  });

  it('returns 10 for Vampire critical', () => {
    expect(threatWeight(makeCreature('vampire', { topSeverity: 'critical' }))).toBe(10);
  });

  it('returns 8 for Vampire high', () => {
    expect(threatWeight(makeCreature('vampire', { topSeverity: 'high' }))).toBe(8);
  });

  it('returns 5 for Vampire medium', () => {
    expect(threatWeight(makeCreature('vampire', { topSeverity: 'medium' }))).toBe(5);
  });

  it('returns 3 for Vampire low', () => {
    expect(threatWeight(makeCreature('vampire', { topSeverity: 'low' }))).toBe(3);
  });

  it('returns 3 for Vampire with null topSeverity (defaults to low)', () => {
    expect(threatWeight(makeCreature('vampire', { topSeverity: undefined }))).toBe(3);
  });

  it('returns 6 for Tombstone', () => {
    expect(threatWeight(makeCreature('tombstone'))).toBe(6);
  });

  it('returns 4 for Ghost 2 majors behind', () => {
    expect(threatWeight(makeCreature('ghost', { majorsBehind: 2 }))).toBe(4);
  });

  it('returns 10 for Ghost 5 majors behind (capped)', () => {
    expect(threatWeight(makeCreature('ghost', { majorsBehind: 5 }))).toBe(10);
  });

  it('caps Ghost at 10 for 10 majors behind', () => {
    expect(threatWeight(makeCreature('ghost', { majorsBehind: 10 }))).toBe(10);
  });

  it('returns 0 for Lantern', () => {
    expect(threatWeight(makeCreature('lantern'))).toBe(0);
  });

  it('returns 0 for Unknown', () => {
    expect(threatWeight(makeCreature('unknown'))).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Unit tests — computeScore
// ---------------------------------------------------------------------------

describe('computeScore', () => {
  it('returns 0 for empty array', () => {
    expect(computeScore([])).toBe(0);
  });

  it('returns 0 for all Lanterns', () => {
    const creatures = [makeCreature('lantern'), makeCreature('lantern')];
    expect(computeScore(creatures)).toBe(0);
  });

  it('returns 100 for all Zombies', () => {
    const creatures = [makeCreature('zombie'), makeCreature('zombie')];
    expect(computeScore(creatures)).toBe(100);
  });

  it('returns 100 for a single critical Vampire', () => {
    const creatures = [makeCreature('vampire', { topSeverity: 'critical' })];
    expect(computeScore(creatures)).toBe(100);
  });

  it('returns 0 for all Unknown creatures', () => {
    const creatures = [makeCreature('unknown'), makeCreature('unknown')];
    expect(computeScore(creatures)).toBe(0);
  });

  it('returns 0 for a single Unknown creature', () => {
    expect(computeScore([makeCreature('unknown')])).toBe(0);
  });

  it('excludes Unknown from denominator', () => {
    // 1 zombie (weight 10) + 1 unknown (excluded) → 10 / (1 × 10) × 100 = 100
    const creatures = [makeCreature('zombie'), makeCreature('unknown')];
    expect(computeScore(creatures)).toBe(100);
  });

  it('computes mixed score correctly', () => {
    // 1 zombie (10) + 1 lantern (0) → 10 / (2 × 10) × 100 = 50
    const creatures = [makeCreature('zombie'), makeCreature('lantern')];
    expect(computeScore(creatures)).toBe(50);
  });

  it('computes Tombstone score correctly', () => {
    // 1 tombstone (6) → 6 / 10 × 100 = 60
    const creatures = [makeCreature('tombstone')];
    expect(computeScore(creatures)).toBe(60);
  });

  it('computes Ghost score for 5 majors behind', () => {
    // Ghost 5 majors (capped) → weight 10 → 10 / 10 × 100 = 100
    const creatures = [makeCreature('ghost', { majorsBehind: 5 })];
    expect(computeScore(creatures)).toBe(100);
  });

  it('computes Ghost score for 2 majors behind', () => {
    // Ghost 2 majors → weight 4 → 4 / 10 × 100 = 40
    const creatures = [makeCreature('ghost', { majorsBehind: 2 })];
    expect(computeScore(creatures)).toBe(40);
  });

  it('rounds to nearest integer', () => {
    // 2 tombstones (6+6=12), 1 lantern (0) → 12/30×100 = 40 exactly
    const creatures = [
      makeCreature('tombstone'),
      makeCreature('tombstone'),
      makeCreature('lantern'),
    ];
    expect(Number.isInteger(computeScore(creatures))).toBe(true);
  });

  it('never returns negative', () => {
    expect(computeScore([makeCreature('lantern')])).toBeGreaterThanOrEqual(0);
  });

  it('never returns above 100', () => {
    const creatures = Array(100).fill(null).map(() => makeCreature('zombie'));
    expect(computeScore(creatures)).toBeLessThanOrEqual(100);
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Arbitrary Creature with any valid primary kind */
const arbCreature: fc.Arbitrary<Creature> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 20 }),
  installedVersion: fc.string({ minLength: 1, maxLength: 10 }),
  latestVersion: fc.string({ minLength: 1, maxLength: 10 }),
  lastPublishDate: fc.option(fc.date(), { nil: null }),
  weeklyDownloads: fc.option(fc.nat(10_000_000), { nil: null }),
  deprecationMessage: fc.option(fc.string({ maxLength: 100 }), { nil: null }),
  cves: fc.constant([]),
  fetchError: fc.option(fc.string({ maxLength: 100 }), { nil: null }),
  isDev: fc.boolean(),
  classification: fc.record({
    primaryKind: fc.constantFrom(
      'tombstone', 'zombie', 'vampire', 'ghost', 'lantern', 'unknown'
    ) as fc.Arbitrary<CreatureKind>,
    matchedConditions: fc.constant([]),
    majorsBehind: fc.nat(10),
    topSeverity: fc.option(
      fc.constantFrom('critical', 'high', 'medium', 'low') as fc.Arbitrary<CveSeverity>,
      { nil: null }
    ),
  }),
});

// Feature: dependency-graveyard, Property P4: Score is bounded [0, 100]
describe('P4 — score is bounded [0, 100]', () => {
  it('computeScore always returns integer in [0, 100]', () => {
    fc.assert(
      fc.property(
        fc.array(arbCreature, { minLength: 1, maxLength: 20 }),
        (creatures) => {
          const score = computeScore(creatures);
          return (
            Number.isInteger(score) &&
            score >= 0 &&
            score <= 100
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P5: Score is monotonic (weakly)
describe('P5 — score is monotonic', () => {
  it('adding a creature with HIGHER weight than all existing does not decrease score', () => {
    // P5 as stated: "Adding a package with a higher threat weight than any existing
    // package SHALL NOT decrease the haunting score."
    // This means the new creature must have weight > max(existing weights).
    // The normalized-average formula is monotone only in this restricted sense.

    fc.assert(
      fc.property(
        // Start with an array where all creatures have weight <= 6 (tombstone)
        fc.array(
          fc.oneof(
            fc.constant(makeCreature('lantern')),           // 0
            fc.constant(makeCreature('ghost', { majorsBehind: 2 })), // 4
            fc.constant(makeCreature('tombstone')),          // 6
          ),
          { minLength: 1, maxLength: 10 }
        ),
        // The extra creature must have weight strictly higher than tombstone (6):
        // zombie or critical vampire = 10
        fc.oneof(
          fc.constant(makeCreature('zombie')),
          fc.constant(makeCreature('vampire', { topSeverity: 'critical' })),
        ),
        (creatures, extra) => {
          // Verify our test setup: extra weight (10) > all existing weights
          // (lantern=0, ghost2=4, tombstone=6)
          const before = computeScore(creatures);
          const after = computeScore([...creatures, extra]);
          return after >= before;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P6: Score empty-safe
describe('P6 — score empty-safe', () => {
  it('computeScore([]) returns 0', () => {
    expect(computeScore([])).toBe(0);
  });

  it('computeScore with only Unknown creatures returns 0', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.constant(makeCreature('unknown')),
          { minLength: 1, maxLength: 10 }
        ),
        (creatures) => computeScore(creatures) === 0
      ),
      { numRuns: 100 }
    );
  });
});
