import { describe, it, expect } from 'vitest';
import { fetchGithubPackageJson } from '../github.ts';
import type { Fetcher } from '../types.ts';

function okFetcher(body: string, status = 200): Fetcher {
  return () => Promise.resolve(new Response(body, { status }));
}

function errorFetcher(): Fetcher {
  return () => Promise.reject(new Error('Network error'));
}

/** Returns 404 for main branch, 200 for master branch */
function mainNotFoundFetcher(body: string): Fetcher {
  return (url: string) => {
    if (url.includes('/main/')) {
      return Promise.resolve(new Response('Not Found', { status: 404 }));
    }
    return Promise.resolve(new Response(body, { status: 200 }));
  };
}

/** Returns 404 for both branches */
function bothNotFoundFetcher(): Fetcher {
  return () => Promise.resolve(new Response('Not Found', { status: 404 }));
}

const SAMPLE_PACKAGE_JSON = JSON.stringify({ name: 'sample', version: '1.0.0', dependencies: {} });

describe('fetchGithubPackageJson', () => {
  it('fetches from main branch on success', async () => {
    const result = await fetchGithubPackageJson(
      'https://github.com/facebook/react',
      okFetcher(SAMPLE_PACKAGE_JSON)
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(SAMPLE_PACKAGE_JSON);
    }
  });

  it('falls back to master when main returns 404', async () => {
    const result = await fetchGithubPackageJson(
      'https://github.com/facebook/react',
      mainNotFoundFetcher(SAMPLE_PACKAGE_JSON)
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(SAMPLE_PACKAGE_JSON);
    }
  });

  it('returns GITHUB_NOT_FOUND when both branches return 404', async () => {
    const result = await fetchGithubPackageJson(
      'https://github.com/owner/repo',
      bothNotFoundFetcher()
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('GITHUB_NOT_FOUND');
      expect(result.error.message).toContain('owner/repo');
    }
  });

  it('returns GITHUB_NOT_FOUND for a non-GitHub URL', async () => {
    const result = await fetchGithubPackageJson(
      'https://gitlab.com/foo/bar',
      okFetcher(SAMPLE_PACKAGE_JSON)
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('GITHUB_NOT_FOUND');
    }
  });

  it('returns GITHUB_NOT_FOUND for a URL missing the repo part', async () => {
    const result = await fetchGithubPackageJson(
      'https://github.com/justowner',
      okFetcher('')
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('GITHUB_NOT_FOUND');
    }
  });

  it('returns FETCH_NETWORK_ERROR on network failure', async () => {
    const result = await fetchGithubPackageJson(
      'https://github.com/owner/repo',
      errorFetcher()
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });

  it('constructs the correct raw GitHub URL', async () => {
    let capturedUrl = '';
    const capturingFetcher: Fetcher = (url) => {
      capturedUrl = url;
      return Promise.resolve(new Response(SAMPLE_PACKAGE_JSON, { status: 200 }));
    };
    await fetchGithubPackageJson('https://github.com/facebook/react', capturingFetcher);
    expect(capturedUrl).toBe(
      'https://raw.githubusercontent.com/facebook/react/main/package.json'
    );
  });

  it('handles GitHub URLs with trailing paths', async () => {
    // e.g. https://github.com/owner/repo/tree/main
    const result = await fetchGithubPackageJson(
      'https://github.com/owner/repo/tree/main',
      okFetcher(SAMPLE_PACKAGE_JSON)
    );
    // Should extract owner=owner, repo=repo and attempt fetch
    expect(result.ok).toBe(true);
  });
});
