// src/core/github.ts
// Fetch package.json from a public GitHub repository.
// No DOM, no fetch globals — receives Fetcher as parameter.

import type { Fetcher, Result, AppError } from './types.ts';
import { fetchWithTimeout } from './fetcher.ts';

const RAW_GITHUB = 'https://raw.githubusercontent.com';

/**
 * Extracts owner/repo from a GitHub URL.
 * Accepts: https://github.com/<owner>/<repo>[/...]
 * Returns null if the URL doesn't match.
 */
function parseGithubUrl(url: string): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'github.com') return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0]!, repo: parts[1]! };
  } catch {
    return null;
  }
}

/**
 * Fetches package.json from a GitHub repo URL.
 * Tries `main` branch first; falls back to `master` on 404.
 * Returns the raw package.json text on success.
 */
export async function fetchGithubPackageJson(
  repoUrl: string,
  fetcher: Fetcher
): Promise<Result<string, AppError>> {
  const parsed = parseGithubUrl(repoUrl);
  if (!parsed) {
    return {
      ok: false,
      error: {
        code: 'GITHUB_NOT_FOUND',
        message: `Invalid GitHub URL: ${repoUrl}. Expected https://github.com/<owner>/<repo>`,
      },
    };
  }

  const { owner, repo } = parsed;

  // Try main branch first
  const mainUrl = `${RAW_GITHUB}/${owner}/${repo}/main/package.json`;
  const mainResult = await fetchWithTimeout(fetcher, mainUrl);

  if (mainResult.ok && mainResult.value.status === 200) {
    return readTextBody(mainResult.value, owner, repo);
  }

  // 404 on main → retry with master
  if (mainResult.ok && mainResult.value.status === 404) {
    const masterUrl = `${RAW_GITHUB}/${owner}/${repo}/master/package.json`;
    const masterResult = await fetchWithTimeout(fetcher, masterUrl);

    if (masterResult.ok && masterResult.value.status === 200) {
      return readTextBody(masterResult.value, owner, repo);
    }

    if (masterResult.ok && masterResult.value.status === 404) {
      return {
        ok: false,
        error: {
          code: 'GITHUB_NOT_FOUND',
          message: `Could not find package.json in ${owner}/${repo} on main or master branch`,
        },
      };
    }

    if (!masterResult.ok) {
      return { ok: false, error: masterResult.error };
    }

    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `GitHub returned ${masterResult.value.status} for ${owner}/${repo}`,
      },
    };
  }

  // Other error on main (network, timeout, etc.)
  if (!mainResult.ok) {
    return { ok: false, error: mainResult.error };
  }

  return {
    ok: false,
    error: {
      code: 'FETCH_NETWORK_ERROR',
      message: `GitHub returned ${mainResult.value.status} for ${owner}/${repo}`,
    },
  };
}

async function readTextBody(
  response: Response,
  owner: string,
  repo: string
): Promise<Result<string, AppError>> {
  try {
    const text = await response.text();
    return { ok: true, value: text };
  } catch {
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: `Failed to read response body from ${owner}/${repo}`,
      },
    };
  }
}
