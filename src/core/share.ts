// src/core/share.ts
// URL fragment encode/decode for shareable app state.
// Pure functions — no DOM, no React, no fetch globals.
// Uses URL-safe Base64 and JSON.

import type { ShareState } from './types.ts';

/**
 * Encode a ShareState to a URL fragment string (without the leading '#').
 * Uses URL-safe Base64 encoding of the JSON payload.
 */
export function encodeShareState(state: ShareState): string {
  const json = JSON.stringify(state);
  return toBase64Url(json);
}

/**
 * Decode a URL fragment string back to ShareState.
 * Returns null if the fragment is empty, malformed, or structurally invalid.
 */
export function decodeShareState(fragment: string): ShareState | null {
  if (!fragment || fragment.trim() === '') return null;

  // Strip leading '#' if present (browser may include it)
  const clean = fragment.startsWith('#') ? fragment.slice(1) : fragment;
  if (!clean) return null;

  let json: string;
  try {
    json = fromBase64Url(clean);
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  return validateShareState(parsed);
}

// ---------------------------------------------------------------------------
// URL-safe Base64 helpers
// ---------------------------------------------------------------------------

/**
 * Encode a UTF-8 string to URL-safe Base64.
 * URL-safe Base64 replaces + with - and / with _, and strips padding =.
 */
function toBase64Url(text: string): string {
  // btoa works on binary strings; we need to encode UTF-8 chars first
  const bytes = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  return btoa(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Decode a URL-safe Base64 string back to a UTF-8 string.
 * Throws if input is not valid Base64.
 */
function fromBase64Url(encoded: string): string {
  // Restore standard Base64 characters and add padding
  const standard = encoded
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(encoded.length + ((4 - (encoded.length % 4)) % 4), '=');

  const binary = atob(standard);
  // Decode UTF-8 from binary string
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return decodeURIComponent(
    Array.from(bytes)
      .map(b => '%' + b.toString(16).padStart(2, '0'))
      .join('')
  );
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validateShareState(raw: unknown): ShareState | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (obj['mode'] === 'github') {
    if (typeof obj['githubUrl'] !== 'string') return null;
    return { mode: 'github', githubUrl: obj['githubUrl'] };
  }

  if (obj['mode'] === 'content') {
    if (typeof obj['contentHash'] !== 'string') return null;
    if (typeof obj['compressedContent'] !== 'string') return null;
    return {
      mode: 'content',
      contentHash: obj['contentHash'],
      compressedContent: obj['compressedContent'],
    };
  }

  return null;
}
