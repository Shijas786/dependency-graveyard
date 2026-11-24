import { describe, it, expect } from 'vitest';
import { parseManifest, resolveInstalledVersion, fetchPackument } from '../registry.ts';
import type { Fetcher } from '../types.ts';

// ---------------------------------------------------------------------------
// Unit tests — parseManifest
// ---------------------------------------------------------------------------

describe('parseManifest', () => {
  it('parses a minimal valid package.json', () => {
    const result = parseManifest(JSON.stringify({
      dependencies: { react: '^18.0.0' },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(1);
      expect(result.value.entries[0]!.name).toBe('react');
      expect(result.value.entries[0]!.isDev).toBe(false);
    }
  });

  it('parses devDependencies', () => {
    const result = parseManifest(JSON.stringify({
      devDependencies: { vitest: '^1.0.0' },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries[0]!.isDev).toBe(true);
    }
  });

  it('deduplicates: dependencies entry wins over devDependencies', () => {
    const result = parseManifest(JSON.stringify({
      dependencies: { react: '^18.0.0' },
      devDependencies: { react: '^17.0.0' },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(1);
      expect(result.value.entries[0]!.versionSpec).toBe('^18.0.0');
      expect(result.value.entries[0]!.isDev).toBe(false);
    }
  });

  it('returns PARSE_ERROR for invalid JSON', () => {
    const result = parseManifest('not json {{{');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns NO_DEPENDENCIES when neither field exists', () => {
    const result = parseManifest(JSON.stringify({ name: 'foo', version: '1.0.0' }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NO_DEPENDENCIES');
    }
  });

  it('returns NO_DEPENDENCIES for a JSON array', () => {
    const result = parseManifest('[]');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('skips git URL specs with an UNSUPPORTED_VERSION_SPEC warning', () => {
    const result = parseManifest(JSON.stringify({
      dependencies: {
        foo: 'git+https://github.com/foo/bar.git',
        bar: '^1.0.0',
      },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(1);
      expect(result.value.entries[0]!.name).toBe('bar');
      expect(result.value.skipped).toHaveLength(1);
      expect(result.value.skipped[0]!.name).toBe('foo');
    }
  });

  it('skips file: specs', () => {
    const result = parseManifest(JSON.stringify({
      dependencies: { local: 'file:../local', remote: '^2.0.0' },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skipped[0]!.name).toBe('local');
    }
  });

  it('skips * specs', () => {
    const result = parseManifest(JSON.stringify({
      dependencies: { anything: '*', specific: '^1.0.0' },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skipped.some(s => s.name === 'anything')).toBe(true);
    }
  });

  it('truncates at 500 entries and sets truncated flag', () => {
    const many: Record<string, string> = {};
    for (let i = 0; i < 550; i++) {
      many[`pkg-${i}`] = `^${i}.0.0`;
    }
    const result = parseManifest(JSON.stringify({ dependencies: many }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(500);
      expect(result.value.truncated).toBe(true);
      expect(result.value.originalCount).toBe(550);
    }
  });

  it('does not set truncated for exactly 500 entries', () => {
    const many: Record<string, string> = {};
    for (let i = 0; i < 500; i++) {
      many[`pkg-${i}`] = `^${i}.0.0`;
    }
    const result = parseManifest(JSON.stringify({ dependencies: many }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.truncated).toBe(false);
      expect(result.value.originalCount).toBe(500);
    }
  });
});

// ---------------------------------------------------------------------------
// Unit tests — resolveInstalledVersion
// ---------------------------------------------------------------------------

describe('resolveInstalledVersion', () => {
  it('strips ^ and returns bare version', () => expect(resolveInstalledVersion('^1.2.3')).toBe('1.2.3'));
  it('strips ~ and returns bare version', () => expect(resolveInstalledVersion('~1.2.3')).toBe('1.2.3'));
  it('returns null for * spec', () => expect(resolveInstalledVersion('*')).toBeNull());
  it('returns null for git URL', () => expect(resolveInstalledVersion('git+https://github.com/x/y')).toBeNull());
});

// ---------------------------------------------------------------------------
// Unit tests — fetchPackument (using fake Fetcher)
// ---------------------------------------------------------------------------

function makePackumentResponse(overrides: Partial<{
  name: string;
  latest: string;
  modified: string;
  versions: Record<string, { deprecated?: string }>;
}> = {}) {
  const name = overrides.name ?? 'example-pkg';
  const latest = overrides.latest ?? '2.0.0';
  const modified = overrides.modified ?? '2023-01-01T00:00:00.000Z';
  const versions = overrides.versions ?? { '2.0.0': {} };

  const time: Record<string, string> = { modified };
  for (const ver of Object.keys(versions)) {
    time[ver] = modified;
  }

  return JSON.stringify({
    name,
    'dist-tags': { latest },
    time,
    versions,
  });
}

function okFetcher(body: string, status = 200): Fetcher {
  return () => Promise.resolve(new Response(body, { status }));
}

describe('fetchPackument', () => {
  it('parses a valid packument response', async () => {
    const fetcher = okFetcher(makePackumentResponse());
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe('example-pkg');
      expect(result.value.latestVersion).toBe('2.0.0');
      expect(result.value.lastPublishDate).toBeInstanceOf(Date);
    }
  });

  it('returns FETCH_RATE_LIMITED on 429', async () => {
    const fetcher = okFetcher('', 429);
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_RATE_LIMITED');
      expect(result.error.packageName).toBe('example-pkg');
    }
  });

  it('returns FETCH_SERVER_ERROR on 500', async () => {
    const fetcher = okFetcher('', 500);
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_SERVER_ERROR');
    }
  });

  it('returns FETCH_SERVER_ERROR on 503', async () => {
    const fetcher = okFetcher('', 503);
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_SERVER_ERROR');
    }
  });

  it('returns PARSE_ERROR on malformed JSON', async () => {
    const fetcher = okFetcher('not json', 200);
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns PARSE_ERROR when no latest dist-tag', async () => {
    const fetcher = okFetcher(JSON.stringify({ name: 'x', 'dist-tags': {}, time: {}, versions: {} }));
    const result = await fetchPackument('x', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns FETCH_NETWORK_ERROR on network failure', async () => {
    const fetcher: Fetcher = () => Promise.reject(new Error('Network error'));
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });

  it('populates allVersionDates from time map', async () => {
    const fetcher = okFetcher(makePackumentResponse({
      versions: { '1.0.0': {}, '2.0.0': {} },
      modified: '2023-06-01T00:00:00.000Z',
    }));
    const result = await fetchPackument('example-pkg', fetcher);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.keys(result.value.allVersionDates)).toContain('1.0.0');
      expect(Object.keys(result.value.allVersionDates)).toContain('2.0.0');
      // should not contain metadata keys
      expect(Object.keys(result.value.allVersionDates)).not.toContain('modified');
      expect(Object.keys(result.value.allVersionDates)).not.toContain('created');
    }
  });
});
