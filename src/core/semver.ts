// src/core/semver.ts
// Version comparison and "majors behind" calculation.
// No DOM, no React, no fetch globals.

/** Range operator prefix characters that can appear at the start of a version spec. */
const RANGE_PREFIX_RE = /^[~^>=<v\s]*/;

/**
 * Strips range operators (^, ~, >=, >, =, <, <=, v) from the start of a
 * version spec and returns the bare version string, or null if the spec is
 * unsupported (git URL, file: path, *, workspace:, etc.).
 */
export function stripRange(versionSpec: string): string | null {
  const spec = versionSpec.trim();

  // Unsupported specs
  if (
    spec === '*' ||
    spec === '' ||
    spec.startsWith('git') ||
    spec.startsWith('http') ||
    spec.startsWith('file:') ||
    spec.startsWith('workspace:') ||
    spec.startsWith('link:') ||
    spec.startsWith('portal:') ||
    spec.startsWith('catalog:')
  ) {
    return null;
  }

  // Handle range expressions like ">=1.0.0 <2.0.0" — take the first part
  const spaceIdx = spec.indexOf(' ');
  const firstPart = spaceIdx === -1 ? spec : spec.slice(0, spaceIdx);

  const stripped = firstPart.replace(RANGE_PREFIX_RE, '');

  // Basic validation: must start with a digit
  if (!/^\d/.test(stripped)) {
    return null;
  }

  return stripped;
}

/**
 * Parses a semver string into [major, minor, patch] integers.
 * Pre-release labels after '-' are ignored for comparison purposes.
 * Returns [0, 0, 0] for unparseable input.
 */
function parseSemver(version: string): [number, number, number] {
  // Strip any leading 'v'
  const v = version.replace(/^v/, '');
  // Strip pre-release / build metadata
  const base = v.split('-')[0]!.split('+')[0]!;
  const parts = base.split('.').map(Number);
  const major = Number.isFinite(parts[0]) ? (parts[0] ?? 0) : 0;
  const minor = Number.isFinite(parts[1]) ? (parts[1] ?? 0) : 0;
  const patch = Number.isFinite(parts[2]) ? (parts[2] ?? 0) : 0;
  return [major, minor, patch];
}

/**
 * Returns true if semver string a is strictly greater than b.
 * Compares major, then minor, then patch. Pre-release labels are ignored.
 */
export function semverGt(a: string, b: string): boolean {
  const [aMaj, aMin, aPat] = parseSemver(a);
  const [bMaj, bMin, bPat] = parseSemver(b);
  if (aMaj !== bMaj) return aMaj > bMaj;
  if (aMin !== bMin) return aMin > bMin;
  return aPat > bPat;
}

/**
 * Returns the number of major version increments between installed and latest.
 * Returns 0 if installed >= latest or versions are equal.
 * Never returns a negative number.
 */
export function majorsBehind(installed: string, latest: string): number {
  const [iMaj] = parseSemver(installed);
  const [lMaj] = parseSemver(latest);
  const diff = lMaj - iMaj;
  return diff > 0 ? diff : 0;
}
