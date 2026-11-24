import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { stripRange, semverGt, majorsBehind } from '../semver.ts';

// ---------------------------------------------------------------------------
// Unit tests — stripRange
// ---------------------------------------------------------------------------

describe('stripRange', () => {
  it('strips ^ prefix', () => expect(stripRange('^1.2.3')).toBe('1.2.3'));
  it('strips ~ prefix', () => expect(stripRange('~1.2.3')).toBe('1.2.3'));
  it('strips >= prefix', () => expect(stripRange('>=1.2.3')).toBe('1.2.3'));
  it('strips > prefix', () => expect(stripRange('>1.2.3')).toBe('1.2.3'));
  it('strips = prefix', () => expect(stripRange('=1.2.3')).toBe('1.2.3'));
  it('strips leading v', () => expect(stripRange('v1.2.3')).toBe('1.2.3'));
  it('handles bare version with no prefix', () => expect(stripRange('1.2.3')).toBe('1.2.3'));
  it('returns null for *', () => expect(stripRange('*')).toBeNull());
  it('returns null for empty string', () => expect(stripRange('')).toBeNull());
  it('returns null for git URL', () => expect(stripRange('git+https://github.com/foo/bar')).toBeNull());
  it('returns null for file: path', () => expect(stripRange('file:../local')).toBeNull());
  it('returns null for workspace: spec', () => expect(stripRange('workspace:^')).toBeNull());
  it('handles range expressions by taking first part', () => {
    expect(stripRange('>=1.0.0 <2.0.0')).toBe('1.0.0');
  });
});

// ---------------------------------------------------------------------------
// Unit tests — semverGt
// ---------------------------------------------------------------------------

describe('semverGt', () => {
  it('returns false for equal versions', () => expect(semverGt('1.0.0', '1.0.0')).toBe(false));
  it('returns true when major is greater', () => expect(semverGt('2.0.0', '1.9.9')).toBe(true));
  it('returns false when major is less', () => expect(semverGt('1.9.9', '2.0.0')).toBe(false));
  it('returns true when minor is greater', () => expect(semverGt('1.2.0', '1.1.9')).toBe(true));
  it('returns true when patch is greater', () => expect(semverGt('1.0.1', '1.0.0')).toBe(true));
  it('handles 0.x versions', () => expect(semverGt('0.2.0', '0.1.0')).toBe(true));
  it('ignores pre-release labels', () => {
    // 2.0.0-beta is NOT greater than 2.0.0 by semver, but we strip pre-release
    // so they compare equal at base version
    expect(semverGt('2.0.0-beta', '2.0.0')).toBe(false);
  });
  it('handles single-digit major versions', () => expect(semverGt('10.0.0', '9.0.0')).toBe(true));
});

// ---------------------------------------------------------------------------
// Unit tests — majorsBehind
// ---------------------------------------------------------------------------

describe('majorsBehind', () => {
  it('returns 0 for equal versions', () => expect(majorsBehind('1.0.0', '1.0.0')).toBe(0));
  it('returns 0 when installed is ahead', () => expect(majorsBehind('3.0.0', '2.0.0')).toBe(0));
  it('returns 1 for one major behind', () => expect(majorsBehind('1.0.0', '2.0.0')).toBe(1));
  it('returns 2 for two majors behind', () => expect(majorsBehind('1.0.0', '3.0.0')).toBe(2));
  it('returns 5 for five majors behind', () => expect(majorsBehind('1.0.0', '6.0.0')).toBe(5));
  it('ignores minor/patch differences', () => expect(majorsBehind('2.9.9', '2.0.0')).toBe(0));
  it('handles 0.x packages', () => expect(majorsBehind('0.1.0', '0.9.0')).toBe(0));
  it('returns 0 for same major, different minor', () => {
    expect(majorsBehind('2.0.0', '2.5.0')).toBe(0);
  });
  it('never returns negative', () => {
    expect(majorsBehind('5.0.0', '1.0.0')).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

// Feature: dependency-graveyard, Property P7: majorsBehind is non-negative
describe('P7 — majorsBehind is non-negative', () => {
  it('holds for all valid semver pairs', () => {
    fc.assert(
      fc.property(
        fc.nat(20).map(n => `${n}.0.0`),
        fc.nat(20).map(n => `${n}.0.0`),
        (installed, latest) => {
          return majorsBehind(installed, latest) >= 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: dependency-graveyard, Property P8: majorsBehind is zero for equal or newer versions
describe('P8 — majorsBehind zero for equal/newer', () => {
  it('returns 0 for equal versions', () => {
    fc.assert(
      fc.property(
        fc.nat(20).map(n => `${n}.${n}.${n}`),
        (v) => majorsBehind(v, v) === 0
      ),
      { numRuns: 100 }
    );
  });

  it('returns 0 when installed is newer (semverGt)', () => {
    fc.assert(
      fc.property(
        fc.nat(20).map(n => `${n + 1}.0.0`),
        fc.nat(20).map(n => `${n}.0.0`),
        (installed, latest) => {
          // Only test cases where installed is strictly greater in major
          const instMaj = parseInt(installed.split('.')[0]!, 10);
          const latMaj = parseInt(latest.split('.')[0]!, 10);
          if (instMaj <= latMaj) return true; // skip non-applicable cases
          return majorsBehind(installed, latest) === 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});
