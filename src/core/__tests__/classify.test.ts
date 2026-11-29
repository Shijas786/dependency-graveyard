import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { classifyPackage, classifyAll } from '../classify.ts';
import type { PackageFacts, CveRecord, Result, AppError } from '../types.ts';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const NOW = new Date('2024-01-01T00:00:00.000Z');

/** Returns a date that is exactly `years` years before NOW */
function yearsAgo(years: number): Date {
  const d = new Date(NOW);
  d.setFullYear(d.getFullYear() - years);
  return d;
}

/** Returns a date that is `days` days before NOW */
function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

function makeFacts(overrides: Partial<PackageFacts> = {}): PackageFacts {
  return {
    name: 'test-pkg',
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    lastPublishDate: daysAgo(30), // recent
    weeklyDownloads: 1000,
    deprecationMessage: null,
    cves: [],
    majorsBehind: 0,
    ...overrides,
  };
}

function makeCve(overrides: Partial<CveRecord> = {}): CveRecord {
  return {
    id: 'GHSA-test',
    summary: 'A test vulnerability',
    severity: 'high',
    cvssScore: 7.5,
    osvUrl: 'https://osv.dev/vulnerability/GHSA-test',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Unit tests — each creature kind
// ---------------------------------------------------------------------------

describe('classifyPackage', () => {
  it('classifies a healthy package as Lantern', () => {
    const result = classifyPackage(makeFacts(), NOW);
    expect(result.primaryKind).toBe('lantern');
    expect(result.matchedConditions).toHaveLength(0);
  });

  it('classifies a deprecated package as Zombie', () => {
    const result = classifyPackage(
      makeFacts({ deprecationMessage: 'Use foo instead' }),
      NOW
    );
    expect(result.primaryKind).toBe('zombie');
  });

  it('classifies a package with CVEs as Vampire', () => {
    const result = classifyPackage(
      makeFacts({ cves: [makeCve()] }),
      NOW
    );
    expect(result.primaryKind).toBe('vampire');
    expect(result.topSeverity).toBe('high');
  });

  it('assigns critical topSeverity for CVSS >= 9.0', () => {
    const result = classifyPackage(
      makeFacts({ cves: [makeCve({ severity: 'critical', cvssScore: 9.8 })] }),
      NOW
    );
    expect(result.topSeverity).toBe('critical');
  });

  it('assigns medium topSeverity for mixed CVEs', () => {
    const result = classifyPackage(
      makeFacts({
        cves: [
          makeCve({ severity: 'medium', cvssScore: 5.0 }),
          makeCve({ severity: 'low', cvssScore: 2.0 }),
        ],
      }),
      NOW
    );
    expect(result.topSeverity).toBe('medium');
  });

  it('classifies a stale package (>= 3 years) as Tombstone', () => {
    const result = classifyPackage(
      makeFacts({ lastPublishDate: yearsAgo(3) }),
      NOW
    );
    expect(result.primaryKind).toBe('tombstone');
  });

  it('does NOT classify a package just under 3 years as Tombstone', () => {
    // 3 years - 1 day
    const almostThreeYears = new Date(yearsAgo(3).getTime() + 24 * 60 * 60 * 1000);
    const result = classifyPackage(
      makeFacts({ lastPublishDate: almostThreeYears }),
      NOW
    );
    expect(result.primaryKind).toBe('lantern');
  });

  it('classifies a package 2+ majors behind as Ghost', () => {
    const result = classifyPackage(
      makeFacts({ majorsBehind: 2, installedVersion: '1.0.0', latestVersion: '3.0.0' }),
      NOW
    );
    expect(result.primaryKind).toBe('ghost');
    expect(result.majorsBehind).toBe(2);
  });

  it('does NOT classify a package only 1 major behind as Ghost', () => {
    const result = classifyPackage(
      makeFacts({ majorsBehind: 1, installedVersion: '1.0.0', latestVersion: '2.0.0' }),
      NOW
    );
    expect(result.primaryKind).toBe('lantern');
  });

  // --- Boundary values ---

  it('Tombstone threshold: exactly 3 years old IS a Tombstone', () => {
    // yearsAgo(3) uses setFullYear which handles leap years correctly
    const threeYearsAgo = yearsAgo(3);
    const result = classifyPackage(
      makeFacts({ lastPublishDate: threeYearsAgo }),
      NOW
    );
    expect(result.primaryKind).toBe('tombstone');
  });

  it('Ghost threshold: exactly 2 majors behind IS a Ghost', () => {
    const result = classifyPackage(
      makeFacts({ majorsBehind: 2 }),
      NOW
    );
    expect(result.primaryKind).toBe('ghost');
  });

  it('Ghost threshold: exactly 1 major behind is NOT a Ghost', () => {
    const result = classifyPackage(
      makeFacts({ majorsBehind: 1 }),
      NOW
    );
    expect(result.primaryKind).toBe('lantern');
  });

  // --- Multi-condition priority ---

  it('Zombie wins over Vampire (deprecated + CVE)', () => {
    const result = classifyPackage(
      makeFacts({
        deprecationMessage: 'Use foo',
        cves: [makeCve({ severity: 'critical' })],
      }),
      NOW
    );
    expect(result.primaryKind).toBe('zombie');
    // But both conditions are stored
    expect(result.matchedConditions.map(c => c.kind)).toContain('zombie');
    expect(result.matchedConditions.map(c => c.kind)).toContain('vampire');
  });

  it('Zombie wins over Tombstone', () => {
    const result = classifyPackage(
      makeFacts({
        deprecationMessage: 'Use foo',
        lastPublishDate: yearsAgo(5),
      }),
      NOW
    );
    expect(result.primaryKind).toBe('zombie');
  });

  it('Zombie wins over Ghost', () => {
    const result = classifyPackage(
      makeFacts({
        deprecationMessage: 'Use foo',
        majorsBehind: 3,
      }),
      NOW
    );
    expect(result.primaryKind).toBe('zombie');
  });

  it('Vampire wins over Tombstone (CVE + stale)', () => {
    const result = classifyPackage(
      makeFacts({
        cves: [makeCve()],
        lastPublishDate: yearsAgo(4),
      }),
      NOW
    );
    expect(result.primaryKind).toBe('vampire');
  });

  it('Vampire wins over Ghost', () => {
    const result = classifyPackage(
      makeFacts({
        cves: [makeCve()],
        majorsBehind: 3,
      }),
      NOW
    );
    expect(result.primaryKind).toBe('vampire');
  });

  it('Tombstone wins over Ghost', () => {
    const result = classifyPackage(
      makeFacts({
        lastPublishDate: yearsAgo(4),
        majorsBehind: 3,
      }),
      NOW
    );
    expect(result.primaryKind).toBe('tombstone');
  });

  it('stores all matched conditions for multi-condition packages', () => {
    const result = classifyPackage(
      makeFacts({
        deprecationMessage: 'Use foo',
        cves: [makeCve()],
        lastPublishDate: yearsAgo(4),
        majorsBehind: 3,
      }),
      NOW
    );
    const kinds = result.matchedConditions.map(c => c.kind);
    expect(kinds).toContain('zombie');
    expect(kinds).toContain('vampire');
    expect(kinds).toContain('tombstone');
    expect(kinds).toContain('ghost');
  });
});

// ---------------------------------------------------------------------------
// Unit tests — classifyAll
// ---------------------------------------------------------------------------

describe('classifyAll', () => {
  it('creates Unknown creature for failed fetches', () => {
    const factsMap = new Map<string, Result<PackageFacts, AppError>>();
    factsMap.set('broken-pkg', {
      ok: false,
      error: { code: 'FETCH_NETWORK_ERROR', message: 'Network error' },
    });

    const isDev = new Map([['broken-pkg', false]]);
    const creatures = classifyAll(factsMap, isDev, NOW);

    expect(creatures).toHaveLength(1);
    expect(creatures[0]!.classification.primaryKind).toBe('unknown');
    expect(creatures[0]!.fetchError).toBe('Network error');
  });

  it('classifies successful packages correctly', () => {
    const factsMap = new Map<string, Result<PackageFacts, AppError>>();
    factsMap.set('healthy', {
      ok: true,
      value: makeFacts({ name: 'healthy' }),
    });
    factsMap.set('deprecated-pkg', {
      ok: true,
      value: makeFacts({ name: 'deprecated-pkg', deprecationMessage: 'Use bar' }),
    });

    const isDev = new Map([['healthy', false], ['deprecated-pkg', true]]);
    const creatures = classifyAll(factsMap, isDev, NOW);

    const healthy = creatures.find(c => c.name === 'healthy')!;
    expect(healthy.classification.primaryKind).toBe('lantern');
    expect(healthy.isDev).toBe(false);

    const deprecated = creatures.find(c => c.name === 'deprecated-pkg')!;
    expect(deprecated.classification.primaryKind).toBe('zombie');
    expect(deprecated.isDev).toBe(true);
  });

  it('propagates fetchError for unknown creatures', () => {
    const factsMap = new Map<string, Result<PackageFacts, AppError>>();
    factsMap.set('timed-out', {
      ok: false,
      error: { code: 'FETCH_TIMEOUT', message: 'Timed out after 10000ms' },
    });
    const isDev = new Map([['timed-out', false]]);
    const creatures = classifyAll(factsMap, isDev, NOW);
    expect(creatures[0]!.fetchError).toContain('Timed out');
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Arbitrary PackageFacts using fast-check */
const arbFacts: fc.Arbitrary<PackageFacts> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 50 }),
  installedVersion: fc.nat(20).map(n => `${n}.0.0`),
  latestVersion: fc.nat(20).map(n => `${n}.0.0`),
  lastPublishDate: fc.date({ min: new Date('2000-01-01'), max: new Date('2030-01-01') }),
  weeklyDownloads: fc.option(fc.nat(10_000_000), { nil: null }),
  deprecationMessage: fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: null }),
  cves: fc.array(
    fc.record({
      id: fc.string({ minLength: 1, maxLength: 30 }),
      summary: fc.string({ maxLength: 200 }),
      severity: fc.constantFrom('critical', 'high', 'medium', 'low') as fc.Arbitrary<import('../types.ts').CveSeverity>,
      cvssScore: fc.option(fc.float({ min: 0, max: 10, noNaN: true }), { nil: null }),
      osvUrl: fc.string({ minLength: 1 }),
    }),
    { maxLength: 5 }
  ),
  majorsBehind: fc.nat(10),
});

const FIXED_NOW = new Date('2024-01-01T00:00:00.000Z');

// Feature: dependency-graveyard, Property P1: Classification is total
describe('P1 — classification is total', () => {
  it('always returns one of the five creature kinds', () => {
    fc.assert(
      fc.property(arbFacts, (facts) => {
        const result = classifyPackage(facts, FIXED_NOW);
        const validKinds = ['tombstone', 'zombie', 'vampire', 'ghost', 'lantern'];
        return validKinds.includes(result.primaryKind);
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P2: Classification is deterministic
describe('P2 — classification is deterministic', () => {
  it('returns the same primaryKind for the same input called twice', () => {
    fc.assert(
      fc.property(arbFacts, (facts) => {
        const r1 = classifyPackage(facts, FIXED_NOW);
        const r2 = classifyPackage(facts, FIXED_NOW);
        return r1.primaryKind === r2.primaryKind;
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P3: Display priority holds
describe('P3 — display priority holds', () => {
  it('Zombie wins when deprecated is set (regardless of other conditions)', () => {
    fc.assert(
      fc.property(
        arbFacts.map(f => ({ ...f, deprecationMessage: 'deprecated' })),
        (facts) => {
          const result = classifyPackage(facts, FIXED_NOW);
          return result.primaryKind === 'zombie';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('Vampire wins when there are CVEs but no deprecation', () => {
    fc.assert(
      fc.property(
        arbFacts.map(f => ({
          ...f,
          deprecationMessage: null,
          cves: [makeCve()],
        })),
        (facts) => {
          const result = classifyPackage(facts, FIXED_NOW);
          return result.primaryKind === 'vampire';
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P11: Per-package fetch failure does not change other classifications
describe('P11 — per-package failure isolation', () => {
  it('classification of package A is unchanged when package B fails', () => {
    fc.assert(
      fc.property(
        arbFacts,
        arbFacts,
        (factsA, factsB) => {
          // Rename to avoid name collision
          const namedA = { ...factsA, name: 'pkg-a' };
          const namedB = { ...factsB, name: 'pkg-b' };

          // Scan with both A and B succeeding
          const mapBoth = new Map<string, Result<PackageFacts, AppError>>([
            ['pkg-a', { ok: true, value: namedA }],
            ['pkg-b', { ok: true, value: namedB }],
          ]);
          const isDevBoth = new Map([['pkg-a', false], ['pkg-b', false]]);
          const creatures1 = classifyAll(mapBoth, isDevBoth, FIXED_NOW);

          // Scan where B fails
          const mapBFail = new Map<string, Result<PackageFacts, AppError>>([
            ['pkg-a', { ok: true, value: namedA }],
            ['pkg-b', { ok: false, error: { code: 'FETCH_NETWORK_ERROR', message: 'failed' } }],
          ]);
          const creatures2 = classifyAll(mapBFail, isDevBoth, FIXED_NOW);

          const a1 = creatures1.find(c => c.name === 'pkg-a')!;
          const a2 = creatures2.find(c => c.name === 'pkg-a')!;

          return a1.classification.primaryKind === a2.classification.primaryKind;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P12: Tombstone threshold is exactly 3 years
describe('P12 — Tombstone threshold is exactly 3 years', () => {
  it('a package published exactly 3 years ago IS a Tombstone', () => {
    fc.assert(
      fc.property(
        // Pick a NOW date in the range 2015–2030 to get varied dates
        fc.date({ min: new Date('2015-01-01'), max: new Date('2030-01-01') }),
        (now) => {
          // Exactly 3 years before now (using same logic as the classifier)
          const threeYearsAgo = new Date(now);
          threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);

          const facts = makeFacts({
            lastPublishDate: threeYearsAgo,
            deprecationMessage: null,
            cves: [],
            majorsBehind: 0,
          });
          const result = classifyPackage(facts, now);
          return result.primaryKind === 'tombstone';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('a package published one day less than 3 years ago is NOT a Tombstone', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2015-01-02'), max: new Date('2030-01-01') }),
        (now) => {
          const threeYearsAgo = new Date(now);
          threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
          // One day after the tombstone threshold (i.e., not quite 3 years old)
          const oneDayLess = new Date(threeYearsAgo.getTime() + 24 * 60 * 60 * 1000);

          const facts = makeFacts({
            lastPublishDate: oneDayLess,
            deprecationMessage: null,
            cves: [],
            majorsBehind: 0,
          });
          const result = classifyPackage(facts, now);
          // Should NOT be tombstone (unless another condition applies — none do here)
          return result.primaryKind !== 'tombstone';
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P13: Ghost threshold is exactly 2 majors behind
describe('P13 — Ghost threshold is exactly 2 majors behind', () => {
  it('majorsBehind === 1 is NOT a Ghost (when no higher-priority conditions)', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2022-01-01'), max: new Date('2024-01-01') }),
        (recentDate) => {
          const facts = makeFacts({
            lastPublishDate: recentDate,
            deprecationMessage: null,
            cves: [],
            majorsBehind: 1,
          });
          const result = classifyPackage(facts, FIXED_NOW);
          return result.primaryKind !== 'ghost';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('majorsBehind === 2 IS a Ghost (when no higher-priority conditions)', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2022-01-01'), max: new Date('2024-01-01') }),
        (recentDate) => {
          const facts = makeFacts({
            lastPublishDate: recentDate,
            deprecationMessage: null,
            cves: [],
            majorsBehind: 2,
          });
          const result = classifyPackage(facts, FIXED_NOW);
          return result.primaryKind === 'ghost';
        }
      ),
      { numRuns: 100 }
    );
  });
});
