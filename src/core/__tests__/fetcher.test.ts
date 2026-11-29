import { describe, it, expect, vi } from 'vitest';
import { withTimeout, fetchWithTimeout, TimeoutError } from '../fetcher.ts';
import type { Fetcher } from '../types.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Creates a mock Fetcher that never resolves but honours AbortSignal. */
function hangingFetcher(): Fetcher {
  return (_url: string, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal) {
        if (signal.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }
    });
}

/** Creates a mock Fetcher that resolves immediately with a 200 OK. */
function okFetcher(body = '{}'): Fetcher {
  return (_url: string, _init?: RequestInit) =>
    Promise.resolve(new Response(body, { status: 200 }));
}

/** Creates a mock Fetcher that rejects with a network error. */
function networkErrorFetcher(): Fetcher {
  return (_url: string, _init?: RequestInit) =>
    Promise.reject(new Error('Network error'));
}

// ---------------------------------------------------------------------------
// withTimeout — returns a Fetcher
// ---------------------------------------------------------------------------

describe('withTimeout', () => {
  it('passes through a successful response unchanged', async () => {
    const wrapped = withTimeout(okFetcher('{"ok":true}'), 5_000);
    const response = await wrapped('https://example.com');
    expect(response.status).toBe(200);
    const body = await response.json() as unknown;
    expect(body).toEqual({ ok: true });
  });

  it('throws TimeoutError when the underlying fetcher never resolves', async () => {
    vi.useFakeTimers();
    const wrapped = withTimeout(hangingFetcher(), 1_000);

    const fetchPromise = wrapped('https://slow.example.com');
    vi.advanceTimersByTime(1_001);

    await expect(fetchPromise).rejects.toBeInstanceOf(TimeoutError);
    vi.useRealTimers();
  });

  it('propagates non-timeout errors from the underlying fetcher', async () => {
    const wrapped = withTimeout(networkErrorFetcher(), 5_000);
    await expect(wrapped('https://example.com')).rejects.toThrow('Network error');
  });

  it('uses 10 000 ms as the default timeout', async () => {
    vi.useFakeTimers();
    const wrapped = withTimeout(hangingFetcher()); // no explicit timeout

    const fetchPromise = wrapped('https://slow.example.com');
    vi.advanceTimersByTime(9_999);
    // Should not have timed out yet — promise still pending.
    // Advance one more ms to trigger abort.
    vi.advanceTimersByTime(2);

    await expect(fetchPromise).rejects.toBeInstanceOf(TimeoutError);
    vi.useRealTimers();
  });
});

// ---------------------------------------------------------------------------
// fetchWithTimeout — returns Result<Response, AppError>
// ---------------------------------------------------------------------------

describe('fetchWithTimeout', () => {
  it('returns ok:true with the response on success', async () => {
    const result = await fetchWithTimeout(okFetcher('{}'), 'https://example.com');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe(200);
    }
  });

  it('returns ok:false with FETCH_TIMEOUT on timeout', async () => {
    vi.useFakeTimers();
    const promise = fetchWithTimeout(hangingFetcher(), 'https://slow.example.com', undefined, 500);
    vi.advanceTimersByTime(501);
    const result = await promise;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_TIMEOUT');
      expect(result.error.message).toContain('500ms');
    }
    vi.useRealTimers();
  });

  it('returns ok:false with FETCH_NETWORK_ERROR on network failure', async () => {
    const result = await fetchWithTimeout(networkErrorFetcher(), 'https://example.com');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FETCH_NETWORK_ERROR');
    }
  });

  it('never throws — always returns a Result', async () => {
    // Should not throw even when fetcher rejects
    const result = await fetchWithTimeout(networkErrorFetcher(), 'https://example.com');
    expect(typeof result).toBe('object');
    expect('ok' in result).toBe(true);
  });
});
