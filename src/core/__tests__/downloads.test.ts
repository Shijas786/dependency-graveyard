import { describe, it, expect } from 'vitest';
import { fetchWeeklyDownloads } from '../downloads.ts';
import type { Fetcher } from '../types.ts';

function okFetcher(body: string, status = 200): Fetcher {
  return () => Promise.resolve(new Response(body, { status }));
}

function errorFetcher(): Fetcher {
  return () => Promise.reject(new Error('Network error'));
}

describe('fetchWeeklyDownloads', () => {
  it('returns the download count on success', async () => {
    const body = JSON.stringify({
      downloads: 123456,
      package: 'react',
      start: '2024-01-01',
      end: '2024-01-07',
    });
    const result = await fetchWeeklyDownloads('react', okFetcher(body));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(123456);
    }
  });

  it('returns FETCH_RATE_LIMITED on 429', async () => {
    const result = await fetchWeeklyDownloads('react', okFetcher('', 429));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_RATE_LIMITED');
      expect(result.error.packageName).toBe('react');
    }
  });

  it('returns FETCH_SERVER_ERROR on 500', async () => {
    const result = await fetchWeeklyDownloads('react', okFetcher('', 500));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_SERVER_ERROR');
    }
  });

  it('returns FETCH_SERVER_ERROR on 503', async () => {
    const result = await fetchWeeklyDownloads('react', okFetcher('', 503));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_SERVER_ERROR');
    }
  });

  it('returns FETCH_NETWORK_ERROR on network failure', async () => {
    const result = await fetchWeeklyDownloads('react', errorFetcher());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });

  it('returns PARSE_ERROR on malformed JSON', async () => {
    const result = await fetchWeeklyDownloads('react', okFetcher('not json'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns PARSE_ERROR when downloads field is missing', async () => {
    const result = await fetchWeeklyDownloads('react', okFetcher(JSON.stringify({ package: 'react' })));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns FETCH_NETWORK_ERROR on 404', async () => {
    const result = await fetchWeeklyDownloads('nonexistent-pkg', okFetcher('', 404));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });
});
