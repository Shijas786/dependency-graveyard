// src/core/fetcher.ts
// Fetcher type alias + timeout wrapper.
// Zero DOM references — AbortController is available in both browser and Node 18+.

import type { Fetcher, Result, AppError } from './types.ts';

export type { Fetcher };

/**
 * Wraps any Fetcher with an AbortController timeout.
 * Returns a new Fetcher that rejects with a typed AppError on timeout
 * rather than allowing an unhandled rejection to escape core.
 *
 * The returned Fetcher still returns Promise<Response> so it satisfies
 * the Fetcher type — callers that want Result must call withTimeoutResult.
 */
export function withTimeout(fetcher: Fetcher, timeoutMs = 10_000): Fetcher {
  return async (url: string, init?: RequestInit): Promise<Response> => {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(url, {
        ...init,
        signal: controller.signal,
      });
      return response;
    } catch (err) {
      if (isAbortError(err)) {
        throw new TimeoutError(url, timeoutMs);
      }
      throw err;
    } finally {
      clearTimeout(timerId);
    }
  };
}

/** Sentinel error class for timeout, used by withTimeoutResult */
export class TimeoutError extends Error {
  constructor(public readonly url: string, public readonly timeoutMs: number) {
    super(`Fetch timed out after ${timeoutMs}ms: ${url}`);
    this.name = 'TimeoutError';
  }
}

/**
 * Wraps any Fetcher with timeout AND converts network/timeout errors
 * to typed Result<Response, AppError> so callers never see unhandled rejections.
 */
export async function fetchWithTimeout(
  fetcher: Fetcher,
  url: string,
  init?: RequestInit,
  timeoutMs = 10_000
): Promise<Result<Response, AppError>> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(url, { ...init, signal: controller.signal });
    return { ok: true, value: response };
  } catch (err) {
    if (isAbortError(err)) {
      return {
        ok: false,
        error: {
          code: 'FETCH_TIMEOUT',
          message: `Request timed out after ${timeoutMs}ms: ${url}`,
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'FETCH_NETWORK_ERROR',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  } finally {
    clearTimeout(timerId);
  }
}

/** Returns true if err is an AbortError from any environment (browser, Node, jsdom). */
function isAbortError(err: unknown): boolean {
  if (err == null) return false;
  if (typeof err === 'object') {
    const e = err as Record<string, unknown>;
    if (e['name'] === 'AbortError') return true;
    if (typeof e['message'] === 'string' && e['message'].toLowerCase().includes('aborted')) return true;
  }
  return false;
}
