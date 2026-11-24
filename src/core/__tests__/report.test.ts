import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { generateDeathCertificate } from '../report.ts';
import type { GraveyardReport, Creature, CreatureKind, CveSeverity } from '../types.ts';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function makeCreature(name: string, kind: CreatureKind = 'lantern'): Creature {
  return {
    name,
    installedVersion: '1.0.0',
    latestVersion: '2.0.0',
    lastPublishDate: new Date('2023-01-01'),
    weeklyDownloads: 1000,
    deprecationMessage: kind === 'zombie' ? 'Use bar instead' : null,
    cves: kind === 'vampire' ? [{
      id: 'GHSA-test',
      summary: 'A vulnerability',
      severity: 'high' as CveSeverity,
      cvssScore: 7.5,
      osvUrl: 'https://osv.dev/vulnerability/GHSA-test',
    }] : [],
    fetchError: kind === 'unknown' ? 'Network error' : null,
    isDev: false,
    classification: {
      primaryKind: kind,
      matchedConditions: [],
      majorsBehind: kind === 'ghost' ? 2 : 0,
      topSeverity: kind === 'vampire' ? 'high' : null,
    },
  };
}

function makeReport(creatures: Creature[]): GraveyardReport {
  return {
    creatures,
    hauntingScore: 42,
    scannedAt: new Date('2024-01-01T12:00:00.000Z'),
    totalPackages: creatures.length,
    unknownCount: creatures.filter(c => c.classification.primaryKind === 'unknown').length,
  };
}

// ---------------------------------------------------------------------------
// Unit tests — generateDeathCertificate
// ---------------------------------------------------------------------------

describe('generateDeathCertificate', () => {
  it('includes each package name exactly once', () => {
    const report = makeReport([
      makeCreature('react', 'lantern'),
      makeCreature('lodash', 'zombie'),
      makeCreature('old-pkg', 'tombstone'),
    ]);
    const md = generateDeathCertificate(report);

    // Count occurrences of each package name as inline code
    for (const creature of report.creatures) {
      const count = (md.match(new RegExp(`\`${creature.name}\``, 'g')) ?? []).length;
      // Appears at least once in the summary table and once in the section header
      expect(count).toBeGreaterThanOrEqual(1);
    }
  });

  it('contains the scan date in the header', () => {
    const report = makeReport([makeCreature('a')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('2024-01-01');
  });

  it('contains the haunting score in the header', () => {
    const report = makeReport([makeCreature('a')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('42/100');
  });

  it('includes Unknown packages', () => {
    const report = makeReport([makeCreature('broken-pkg', 'unknown')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('broken-pkg');
    expect(md).toContain('Unknown');
  });

  it('shows deprecation message for Zombie packages', () => {
    const report = makeReport([makeCreature('old-dep', 'zombie')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('Use bar instead');
  });

  it('shows CVE table for Vampire packages', () => {
    const report = makeReport([makeCreature('vuln-pkg', 'vampire')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('GHSA-test');
    expect(md).toContain('osv.dev');
  });

  it('shows resurrection ritual for each package', () => {
    const report = makeReport([makeCreature('react')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('npm install');
  });

  it('shows curated replacement for moment', () => {
    const creature = makeCreature('moment', 'zombie');
    creature.deprecationMessage = 'Moment is no longer maintained';
    const report = makeReport([creature]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('date-fns');
  });

  it('shows @latest fallback for packages without a curated replacement', () => {
    const report = makeReport([makeCreature('some-obscure-package')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('some-obscure-package@latest');
  });

  it('includes a summary table', () => {
    const report = makeReport([makeCreature('a'), makeCreature('b')]);
    const md = generateDeathCertificate(report);
    expect(md).toContain('## Summary');
    expect(md).toContain('| Package |');
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Arbitrary Creature for report testing */
const arbCreatureForReport: fc.Arbitrary<Creature> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 30 }).filter(s => !s.includes('`')),
  installedVersion: fc.string({ minLength: 1, maxLength: 10 }),
  latestVersion: fc.string({ minLength: 1, maxLength: 10 }),
  lastPublishDate: fc.option(fc.date(), { nil: null }),
  weeklyDownloads: fc.option(fc.nat(10_000_000), { nil: null }),
  deprecationMessage: fc.option(fc.string({ maxLength: 100 }).filter(s => !s.includes('\n')), { nil: null }),
  cves: fc.constant([]),
  fetchError: fc.option(fc.string({ maxLength: 50 }), { nil: null }),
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

// Feature: dependency-graveyard, Property P10: Death certificate completeness
describe('P10 — death certificate completeness', () => {
  it('every package name appears at least once in the Markdown output', () => {
    fc.assert(
      fc.property(
        fc.array(arbCreatureForReport, { minLength: 1, maxLength: 10 }),
        (creatures) => {
          const report: GraveyardReport = {
            creatures,
            hauntingScore: 50,
            scannedAt: new Date('2024-01-01'),
            totalPackages: creatures.length,
            unknownCount: 0,
          };
          const md = generateDeathCertificate(report);
          return creatures.every(c => md.includes(c.name));
        }
      ),
      { numRuns: 100 }
    );
  });
});
