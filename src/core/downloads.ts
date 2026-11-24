// src/core/downloads.ts
// Fetch weekly download count from api.npmjs.org
// No DOM, no fetch globals — receives Fetcher as parameter.

import type { Fetcher, Result, AppError } from './types.ts';
import { fetchWithTimeout } from './fetcher.ts';

interface DownloadsResponse {
  downloads: number;
  package: string;
  start: string;
  end: string;
}

/**
 * Fetch the last-week download count for an npm package.
 * Returns typed errors for all failure modes; never throws.
 */
export async function fetchWeeklyDownloads(
  name: string,
  fetcher: Fetcher
): Promise<Result<number, AppError>> {
  const url = `https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(name)}`;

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
        message: `Rate limited by npm downloads API for package: ${name}`,
        packageName: name,
      },
    };
  }

  if (response.status >= 500) {
    return {
      ok: false,
      error: {
        code: 'FETCH_SERVER_ERROR',
        message: `npm downloads API returned ${response.status} for package: ${name}`,
        packageName: name,
      },
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `npm downloads API returned ${response.status} for package: ${name}`,
        packageName: name,
      },
    };
  }

  let data: DownloadsResponse;
  try {
    data = (await response.json()) as DownloadsResponse;
  } catch {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: `Failed to parse downloads response for package: ${name}`,
        packageName: name,
      },
    };
  }

  if (typeof data.downloads !== 'number') {
    return {
      ok: false,
      error: {
        code: 'PARSE_ERROR',
        message: `Unexpected downloads response shape for package: ${name}`,
        packageName: name,
      },
    };
  }

  return { ok: true, value: data.downloads };
}
