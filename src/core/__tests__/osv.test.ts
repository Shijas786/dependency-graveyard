import { describe, it, expect } from 'vitest';
import { fetchVulnerabilities, cvssToSeverity } from '../osv.ts';
import type { Fetcher } from '../types.ts';

function okFetcher(body: string, status = 200): Fetcher {
  return () => Promise.resolve(new Response(body, { status }));
}

function errorFetcher(): Fetcher {
  return () => Promise.reject(new Error('Network error'));
}

// ---------------------------------------------------------------------------
// Unit tests — cvssToSeverity
// ---------------------------------------------------------------------------

describe('cvssToSeverity', () => {
  it('returns critical for score >= 9.0', () => {
    expect(cvssToSeverity(9.0)).toBe('critical');
    expect(cvssToSeverity(10.0)).toBe('critical');
    expect(cvssToSeverity(9.8)).toBe('critical');
  });

  it('returns high for score 7.0–8.9', () => {
    expect(cvssToSeverity(7.0)).toBe('high');
    expect(cvssToSeverity(8.9)).toBe('high');
  });

  it('returns medium for score 4.0–6.9', () => {
    expect(cvssToSeverity(4.0)).toBe('medium');
    expect(cvssToSeverity(6.9)).toBe('medium');
  });

  it('returns low for score < 4.0', () => {
    expect(cvssToSeverity(3.9)).toBe('low');
    expect(cvssToSeverity(0)).toBe('low');
  });

  it('returns low for null score', () => {
    expect(cvssToSeverity(null)).toBe('low');
  });

  it('returns low for undefined score', () => {
    expect(cvssToSeverity(undefined)).toBe('low');
  });
});

// ---------------------------------------------------------------------------
// Unit tests — fetchVulnerabilities
// ---------------------------------------------------------------------------

function makeQueryBatchResponse(vulnsPerPackage: Array<Array<{
  id: string;
  summary?: string;
  severity?: Array<{ type: string; score: string }>;
}>>) {
  return JSON.stringify({
    results: vulnsPerPackage.map(vulns => ({ vulns })),
  });
}

describe('fetchVulnerabilities', () => {
  it('returns empty map for empty package list', async () => {
    const result = await fetchVulnerabilities([], okFetcher(''));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.size).toBe(0);
    }
  });

  it('maps vulnerabilities to packages by name@version key', async () => {
    const body = makeQueryBatchResponse([
      [{ id: 'GHSA-1234', summary: 'A vuln', severity: [{ type: 'CVSS_V3', score: '7.5' }] }],
      [],
    ]);
    const result = await fetchVulnerabilities(
      [{ name: 'lodash', version: '4.17.11' }, { name: 'react', version: '18.0.0' }],
      okFetcher(body)
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const lodashCves = result.value.get('lodash@4.17.11');
      expect(lodashCves).toHaveLength(1);
      expect(lodashCves![0]!.id).toBe('GHSA-1234');
      expect(lodashCves![0]!.severity).toBe('high'); // 7.5

      const reactCves = result.value.get('react@18.0.0');
      expect(reactCves).toHaveLength(0);
    }
  });

  it('assigns correct severity based on CVSS score', async () => {
    const body = makeQueryBatchResponse([
      [
        { id: 'CVE-CRIT', severity: [{ type: 'CVSS_V3', score: '9.8' }] },
        { id: 'CVE-HIGH', severity: [{ type: 'CVSS_V3', score: '7.5' }] },
        { id: 'CVE-MED', severity: [{ type: 'CVSS_V3', score: '5.0' }] },
        { id: 'CVE-LOW', severity: [{ type: 'CVSS_V3', score: '2.1' }] },
        { id: 'CVE-NULL' }, // no severity field
      ],
    ]);
    const result = await fetchVulnerabilities(
      [{ name: 'pkg', version: '1.0.0' }],
      okFetcher(body)
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const cves = result.value.get('pkg@1.0.0')!;
      expect(cves[0]!.severity).toBe('critical');
      expect(cves[1]!.severity).toBe('high');
      expect(cves[2]!.severity).toBe('medium');
      expect(cves[3]!.severity).toBe('low');
      expect(cves[4]!.severity).toBe('low'); // null CVSS → low
    }
  });

  it('sets osvUrl correctly', async () => {
    const body = makeQueryBatchResponse([[{ id: 'GHSA-abcd' }]]);
    const result = await fetchVulnerabilities(
      [{ name: 'x', version: '1.0.0' }],
      okFetcher(body)
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.get('x@1.0.0')![0]!.osvUrl).toBe('https://osv.dev/vulnerability/GHSA-abcd');
    }
  });

  it('returns FETCH_RATE_LIMITED on 429', async () => {
    const result = await fetchVulnerabilities(
      [{ name: 'pkg', version: '1.0.0' }],
      okFetcher('', 429)
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_RATE_LIMITED');
    }
  });

  it('returns FETCH_SERVER_ERROR on 500', async () => {
    const result = await fetchVulnerabilities(
      [{ name: 'pkg', version: '1.0.0' }],
      okFetcher('', 500)
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_SERVER_ERROR');
    }
  });

  it('returns FETCH_NETWORK_ERROR on network failure', async () => {
    const result = await fetchVulnerabilities(
      [{ name: 'pkg', version: '1.0.0' }],
      errorFetcher()
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });

  it('returns PARSE_ERROR on malformed JSON', async () => {
    const result = await fetchVulnerabilities(
      [{ name: 'pkg', version: '1.0.0' }],
      okFetcher('not json')
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('splits batches over 100 packages into multiple requests', async () => {
    // Create 150 packages to verify batch splitting
    const packages = Array.from({ length: 150 }, (_, i) => ({
      name: `pkg-${i}`,
      version: '1.0.0',
    }));

    let callCount = 0;
    const countingFetcher: Fetcher = (url, init) => {
      if (url.includes('osv.dev')) {
        callCount++;
        // Parse the body to know how many queries were sent
        const body = JSON.parse(init?.body as string) as { queries: unknown[] };
        const results = Array.from({ length: body.queries.length }, () => ({ vulns: [] }));
        return Promise.resolve(new Response(JSON.stringify({ results }), { status: 200 }));
      }
      return Promise.resolve(new Response('{}', { status: 200 }));
    };

    const result = await fetchVulnerabilities(packages, countingFetcher);
    expect(result.ok).toBe(true);
    // 150 packages → 2 batches (100 + 50)
    expect(callCount).toBe(2);
  });
});
