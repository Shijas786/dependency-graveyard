// src/core/registry.ts
// npm packument fetch + parse; also contains manifest parsing.
// No DOM references, no fetch globals — receives Fetcher as a parameter.

import type {
  Fetcher,
  Result,
  AppError,
  PackumentSummary,
  ParsedManifest,
  ManifestEntry,
} from './types.ts';
import { stripRange } from './semver.ts';
import { fetchWithTimeout } from './fetcher.ts';

/** Hard limit on the number of entries to scan from a single package.json */
export const MAX_ENTRIES = 500;

/** Version specs that look like git URLs or file paths or wildcards */
const UNSUPPORTED_SPEC_RE = /^(git|github:|bitbucket:|gitlab:|http|https|file:|workspace:|link:|portal:|catalog:)/;

/** Checks if a version spec is "pinnable" (not a git URL / file / wildcard) */
function isSupportedSpec(spec: string): boolean {
  if (spec === '*' || spec === '') return false;
  if (UNSUPPORTED_SPEC_RE.test(spec)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Manifest parsing (pure — no fetch)
// ---------------------------------------------------------------------------

/**
 * npm package name validation per npm naming rules: lowercase, URL-safe,
 * optional @scope/ prefix. Names failing this can never resolve on the
 * registry — and must never be interpolated into shell commands.
 */
// Note: uppercase is allowed for grandfathered legacy packages (e.g. JSONStream);
// new publishes must be lowercase but old mixed-case names still resolve.
const NPM_NAME_RE = /^(?:@[a-zA-Z0-9][a-zA-Z0-9._~-]*\/)?[a-zA-Z0-9][a-zA-Z0-9._~-]*$/;

export function isValidPackageName(name: string): boolean {
  return name.length > 0 && name.length <= 214 && NPM_NAME_RE.test(name);
}


/**
 * Parse raw package.json text into a list of dependency entries.
 * Returns PARSE_ERROR on invalid JSON, NO_DEPENDENCIES if neither
 * dependencies nor devDependencies is present.
 */
export function parseManifest(text: string): Result<ParsedManifest, AppError> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  }

  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      error: { code: 'PARSE_ERROR', message: 'package.json must be a JSON object' },
    };
  }

  const manifest = raw as Record<string, unknown>;
  const deps = manifest['dependencies'];
  const devDeps = manifest['devDependencies'];

  if (
    (deps == null || typeof deps !== 'object' || Array.isArray(deps)) &&
    (devDeps == null || typeof devDeps !== 'object' || Array.isArray(devDeps))
  ) {
    return {
      ok: false,
      error: {
        code: 'NO_DEPENDENCIES',
        message: 'No dependencies or devDependencies found in package.json',
      },
    };
  }

  const depsObj: Record<string, string> =
    deps != null && typeof deps === 'object' && !Array.isArray(deps)
      ? (deps as Record<string, string>)
      : {};
  const devDepsObj: Record<string, string> =
    devDeps != null && typeof devDeps === 'object' && !Array.isArray(devDeps)
      ? (devDeps as Record<string, string>)
      : {};

  // Merge: dependencies takes precedence over devDependencies for same name
  const seen = new Set<string>();
  const entries: ManifestEntry[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];

  // Process dependencies first (higher priority)
  for (const [name, spec] of Object.entries(depsObj)) {
    if (typeof spec !== 'string') continue;
    seen.add(name);
    if (!isValidPackageName(name)) {
      skipped.push({ name, reason: 'Invalid package name' });
      continue;
    }
    if (!isSupportedSpec(spec)) {
      skipped.push({ name, reason: `Unsupported version spec: "${spec}"` });
      continue;
    }
    entries.push({ name, versionSpec: spec, isDev: false });
  }

  // Process devDependencies, skipping duplicates
  for (const [name, spec] of Object.entries(devDepsObj)) {
    if (typeof spec !== 'string') continue;
    if (seen.has(name)) continue; // prefer the dependencies entry
    seen.add(name);
    if (!isValidPackageName(name)) {
      skipped.push({ name, reason: 'Invalid package name' });
      continue;
    }
    if (!isSupportedSpec(spec)) {
      skipped.push({ name, reason: `Unsupported version spec: "${spec}"` });
      continue;
    }
    entries.push({ name, versionSpec: spec, isDev: true });
  }

  const originalCount = entries.length;
  const truncated = originalCount > MAX_ENTRIES;
  const finalEntries = truncated ? entries.slice(0, MAX_ENTRIES) : entries;

  return {
    ok: true,
    value: {
      entries: finalEntries,
      skipped,
      truncated,
      originalCount,
    },
  };
}

/**
 * Extracts the base installed version from a version spec.
 * Returns null for unsupported specs.
 */
export function resolveInstalledVersion(versionSpec: string): string | null {
  return stripRange(versionSpec);
}

// ---------------------------------------------------------------------------
// Packument shape (raw API response)
// ---------------------------------------------------------------------------

interface RawPackument {
  name?: string;
  'dist-tags'?: { latest?: string };
  time?: Record<string, string>;
  versions?: Record<string, { deprecated?: string }>;
}

// ---------------------------------------------------------------------------
// fetchPackument — network call
// ---------------------------------------------------------------------------

/**
 * Fetch and parse an npm packument from registry.npmjs.org.
 * Returns typed errors for all failure modes; never throws.
 */
export async function fetchPackument(
  name: string,
  fetcher: Fetcher
): Promise<Result<PackumentSummary, AppError>> {
  const url = `https://registry.npmjs.org/${encodeURIComponent(name)}`;

  const fetchResult = await fetchWithTimeout(fetcher, url);
  if (!fetchResult.ok) {
    return { ok: false, error: { ...fetchResult.error, packageName: name } };
  }

  const response = fetchResult.value;

  if (response.status === 429) {
    return {
      ok: false,
      error: {
        code: 'FETCH_RATE_LIMITED',
        message: `Rate limited by npm registry for package: ${name}`,
        packageName: name,
      },
    };
  }

  if (response.status >= 500) {
    return {
      ok: false,
      error: {
        code: 'FETCH_SERVER_ERROR',
        message: `npm registry returned ${response.status} for package: ${name}`,
        packageName: name,
      },
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `npm registry returned ${response.status} for package: ${name}`,
        packageName: name,
      },
    };
  }

  let packument: RawPackument;
  try {
    packument = (await response.json()) as RawPackument;
  } catch {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: `Failed to parse packument JSON for package: ${name}`,
        packageName: name,
      },
    };
  }

  const latestVersion = packument['dist-tags']?.latest ?? '';
  if (!latestVersion) {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: `No latest version found for package: ${name}`,
        packageName: name,
      },
    };
  }

  const time = packument.time ?? {};
  // `time.modified` is the last publish date for the entire package
  const lastModifiedStr = time['modified'];
  const lastPublishDate = lastModifiedStr
    ? new Date(lastModifiedStr)
    : new Date(0);

  // Build allVersionDates from the time map, excluding metadata keys
  const META_KEYS = new Set(['created', 'modified']);
  const allVersionDates: Record<string, Date> = {};
  for (const [ver, dateStr] of Object.entries(time)) {
    if (!META_KEYS.has(ver)) {
      allVersionDates[ver] = new Date(dateStr);
    }
  }

  const deprecatedVersions: Record<string, string> = {};
  for (const [ver, info] of Object.entries(packument.versions ?? {})) {
    if (info != null && typeof info.deprecated === 'string' && info.deprecated) {
      deprecatedVersions[ver] = info.deprecated;
    }
  }

  return {
    ok: true,
    value: {
      name,
      latestVersion,
      lastPublishDate,
      installedVersionDeprecated: null, // filled in by caller after resolving version
      allVersionDates,
      deprecatedVersions,
    },
  };
}
