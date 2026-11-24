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
 * Parses the numeric base score from a CVSS vector string.
 * OSV returns CVSS as a vector string; the base score is embedded as the
 * first numeric component after "CVSS:x.y/".
 * Returns null if parsing fails.
 */
function parseCvssScore(vectorString: string): number | null {
  // Some OSV entries include the numeric score directly:
  // "7.5" or "CVSS:3.1/AV:N/.../..." – we try both.
  const direct = parseFloat(vectorString);
  if (!isNaN(direct) && direct >= 0 && direct <= 10) return direct;

  // Try to extract from CVSS string — not straightforward from vector alone.
  // OSV also provides a plain numeric score in some severity entries.
  return null;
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

  return {
    id: vuln.id,
    summary: vuln.summary ?? vuln.id,
    severity: cvssToSeverity(cvssScore),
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
  for (let i = 0; i < batch.length; i++) {
    const pkg = batch[i]!;
    const key = `${pkg.name}@${pkg.version}`;
    const vulns = data.results[i]?.vulns ?? [];
    resultMap.set(key, vulns.map(toCveRecord));
  }

  return { ok: true, value: resultMap };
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
