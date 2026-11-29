// src/core/osv.ts
// OSV vulnerability batch query + detail fetch.
// No DOM, no fetch globals — receives Fetcher as parameter.

import type { Fetcher, Result, AppError, CveRecord, CveSeverity } from './types.ts';
import { fetchWithTimeout } from './fetcher.ts';

const OSV_QUERYBATCH_URL = 'https://api.osv.dev/v1/querybatch';
const OSV_VULNS_URL = 'https://api.osv.dev/v1/vulns';
const OSV_WEB_URL = 'https://osv.dev/vulnerability';

/** Maximum packages per querybatch request (OSV limit) */
const BATCH_SIZE = 100;

// ---------------------------------------------------------------------------
// CVSS score → severity mapping (per Requirement 4.3)
// ---------------------------------------------------------------------------

/**
 * Maps a CVSS score to a CveSeverity bucket.
 * Returns 'low' if score is null/undefined.
 */
export function cvssToSeverity(score: number | null | undefined): CveSeverity {
  if (score == null) return 'low';
  if (score >= 9.0) return 'critical';
  if (score >= 7.0) return 'high';
  if (score >= 4.0) return 'medium';
  return 'low';
}

// ---------------------------------------------------------------------------
// Raw OSV API shapes
// ---------------------------------------------------------------------------

interface OsvSeverityEntry {
  type: string;
  score: string; // CVSS string like "CVSS:3.1/AV:N/..."
}

interface OsvVulnSummary {
  id: string;
  aliases?: string[];
  summary?: string;
  severity?: OsvSeverityEntry[];
  database_specific?: { severity?: string };
}

interface OsvQueryResult {
  vulns?: OsvVulnSummary[];
}

interface OsvQueryBatchResponse {
  results: OsvQueryResult[];
}

// ---------------------------------------------------------------------------
// CVSS string parsing
// ---------------------------------------------------------------------------

/**
 * Computes the CVSS 3.x base score from a vector string
 * (e.g. "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H").
 * Returns null if the vector is missing or unparseable.
 */
function parseCvssScore(vectorString: string): number | null {
  // Some OSV entries carry the numeric score directly
  const direct = parseFloat(vectorString);
  if (!isNaN(direct) && direct >= 0 && direct <= 10 && !vectorString.includes('/')) {
    return direct;
  }
  if (!vectorString.startsWith('CVSS:3')) return null;

  const metrics: Record<string, string> = {};
  for (const part of vectorString.split('/').slice(1)) {
    const [k, v] = part.split(':');
    if (k && v) metrics[k] = v;
  }
  const { AV, AC, PR, UI, S, C, I, A } = metrics;
  if (!AV || !AC || !PR || !UI || !S || !C || !I || !A) return null;

  const av = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }[AV];
  const ac = { L: 0.77, H: 0.44 }[AC];
  const prU = { N: 0.85, L: 0.62, H: 0.27 }[PR];
  const prC = { N: 0.85, L: 0.68, H: 0.5 }[PR];
  const ui = { N: 0.85, R: 0.62 }[UI];
  const cia = (m: string) => ({ H: 0.56, L: 0.22, N: 0 })[m];
  if (av == null || ac == null || prU == null || ui == null) return null;
  const pr = S === 'C' ? prC! : prU;
  const cV = cia(C), iV = cia(I), aV = cia(A);
  if (cV == null || iV == null || aV == null) return null;

  const isc = 1 - (1 - cV) * (1 - iV) * (1 - aV);
  const impact = S === 'C'
    ? 7.52 * (isc - 0.029) - 3.25 * Math.pow(isc - 0.02, 15)
    : 6.42 * isc;
  const exploitability = 8.22 * av * ac * pr * ui;
  if (impact <= 0) return 0;

  const roundup = (x: number) => Math.ceil(x * 10 - 1e-9) / 10;
  const base = S === 'C'
    ? roundup(Math.min(1.08 * (impact + exploitability), 10))
    : roundup(Math.min(impact + exploitability, 10));
  return base;
}

/**
 * Maps an OSV database_specific severity label (GitHub advisories use
 * CRITICAL/HIGH/MODERATE/LOW) to a CveSeverity bucket, or null if unknown.
 */
function labelToSeverity(label: string | undefined): CveSeverity | null {
  if (!label) return null;
  const l = label.toLowerCase();
  if (l === 'critical') return 'critical';
  if (l === 'high') return 'high';
  if (l === 'moderate' || l === 'medium') return 'medium';
  if (l === 'low') return 'low';
  return null;
}

function severityRank(sev: CveSeverity): number {
  return { low: 0, medium: 1, high: 2, critical: 3 }[sev];
}

// ---------------------------------------------------------------------------
// Convert raw OSV vuln summaries to CveRecord[]
// ---------------------------------------------------------------------------

function toCveRecord(vuln: OsvVulnSummary): CveRecord {
  // Find a numeric CVSS score from severity entries
  let cvssScore: number | null = null;
  for (const sev of vuln.severity ?? []) {
    const parsed = parseCvssScore(sev.score);
    if (parsed !== null) {
      cvssScore = parsed;
      break;
    }
  }

  const cvssSeverity = cvssToSeverity(cvssScore);
  const labelSeverity = labelToSeverity(vuln.database_specific?.severity);
  // Take the more severe of the two signals; a missing CVSS score must not
  // drag a known-critical advisory down to low.
  const severity =
    labelSeverity != null && severityRank(labelSeverity) > severityRank(cvssSeverity)
      ? labelSeverity
      : cvssScore != null
        ? cvssSeverity
        : (labelSeverity ?? 'low');

  return {
    id: vuln.id,
    summary: vuln.summary ?? vuln.id,
    severity,
    cvssScore,
    osvUrl: `${OSV_WEB_URL}/${vuln.id}`,
  };
}

// ---------------------------------------------------------------------------
// fetchVulnerabilities — batched querybatch
// ---------------------------------------------------------------------------

/**
 * Batch-queries OSV for vulnerabilities for the given packages.
 * Splits into batches of 100 when the list exceeds that limit.
 * Returns a Map from "name@version" → CveRecord[].
 */
export async function fetchVulnerabilities(
  packages: Array<{ name: string; version: string }>,
  fetcher: Fetcher
): Promise<Result<Map<string, CveRecord[]>, AppError>> {
  if (packages.length === 0) {
    return { ok: true, value: new Map() };
  }

  const resultMap = new Map<string, CveRecord[]>();

  // Split into batches of BATCH_SIZE
  for (let i = 0; i < packages.length; i += BATCH_SIZE) {
    const batch = packages.slice(i, i + BATCH_SIZE);
    const batchResult = await fetchOsvBatch(batch, fetcher);
    if (!batchResult.ok) {
      return batchResult;
    }
    for (const [key, cves] of batchResult.value.entries()) {
      resultMap.set(key, cves);
    }
  }

  return { ok: true, value: resultMap };
}

async function fetchOsvBatch(
  batch: Array<{ name: string; version: string }>,
  fetcher: Fetcher
): Promise<Result<Map<string, CveRecord[]>, AppError>> {
  const body = JSON.stringify({
    queries: batch.map(({ name, version }) => ({
      package: { name, ecosystem: 'npm' },
      version,
    })),
  });

  const fetchResult = await fetchWithTimeout(fetcher, OSV_QUERYBATCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  if (!fetchResult.ok) {
    return fetchResult;
  }

  const response = fetchResult.value;

  if (response.status === 429) {
    return {
      ok: false,
      error: {
        code: 'FETCH_RATE_LIMITED',
        message: 'Rate limited by OSV API',
      },
    };
  }

  if (response.status >= 500) {
    return {
      ok: false,
      error: {
        code: 'FETCH_SERVER_ERROR',
        message: `OSV API returned ${response.status}`,
      },
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `OSV API returned ${response.status}`,
      },
    };
  }

  let data: OsvQueryBatchResponse;
  try {
    data = (await response.json()) as OsvQueryBatchResponse;
  } catch {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: 'Failed to parse OSV querybatch response',
      },
    };
  }

  const resultMap = new Map<string, CveRecord[]>();
  const bareIds = new Map<string, Array<{ key: string; index: number }>>();

  for (let i = 0; i < batch.length; i++) {
    const pkg = batch[i]!;
    const key = `${pkg.name}@${pkg.version}`;
    const vulns = data.results[i]?.vulns ?? [];
    const records = vulns.map(toCveRecord);
    // querybatch sometimes returns bare advisory IDs with no severity or
    // summary; queue those for detail hydration so scoring stays accurate
    vulns.forEach((v, index) => {
      const hasSeverity = (v.severity?.length ?? 0) > 0 || v.database_specific?.severity != null;
      if (!hasSeverity && records[index]) {
        const locs = bareIds.get(v.id) ?? [];
        locs.push({ key, index });
        bareIds.set(v.id, locs);
      }
    });
    resultMap.set(key, records);
  }

  if (bareIds.size > 0) {
    const details = await fetchVulnDetails([...bareIds.keys()], fetcher);
    for (const [id, detail] of details.entries()) {
      for (const loc of bareIds.get(id) ?? []) {
        const records = resultMap.get(loc.key);
        if (records && records[loc.index]) {
          records[loc.index] = detail;
        }
      }
    }
  }

  return { ok: true, value: resultMap };
}

const DETAIL_CONCURRENCY = 6;
const DETAIL_CAP = 60;

/**
 * Fetch full detail records for a list of OSV IDs with bounded concurrency.
 * Entries that fail simply keep their minimal record.
 */
async function fetchVulnDetails(
  ids: string[],
  fetcher: Fetcher
): Promise<Map<string, CveRecord>> {
  const out = new Map<string, CveRecord>();
  const capped = ids.slice(0, DETAIL_CAP);
  for (let i = 0; i < capped.length; i += DETAIL_CONCURRENCY) {
    const chunk = capped.slice(i, i + DETAIL_CONCURRENCY);
    await Promise.all(
      chunk.map(async id => {
        const result = await fetchVulnDetail(id, fetcher);
        if (result.ok) {
          // Always keep the requested id — a malformed detail response must
          // never produce a record with an undefined id or broken osvUrl.
          out.set(id, { ...result.value, id, osvUrl: `${OSV_WEB_URL}/${id}` });
        }
      })
    );
  }
  return out;
}

/**
 * Fetch detailed vulnerability information for a single OSV ID.
 * Used when autopsy panel needs full CVE details.
 */
export async function fetchVulnDetail(
  id: string,
  fetcher: Fetcher
): Promise<Result<CveRecord, AppError>> {
  const url = `${OSV_VULNS_URL}/${id}`;
  const fetchResult = await fetchWithTimeout(fetcher, url);
  if (!fetchResult.ok) {
    return fetchResult;
  }

  const response = fetchResult.value;

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `OSV vulns API returned ${response.status} for ${id}`,
      },
    };
  }

  let vuln: OsvVulnSummary;
  try {
    vuln = (await response.json()) as OsvVulnSummary;
  } catch {
    return {
      ok: false,
      error: { code: 'PARSE_ERROR', message: `Failed to parse OSV vuln detail for ${id}` },
    };
  }

  return { ok: true, value: toCveRecord(vuln) };
}
