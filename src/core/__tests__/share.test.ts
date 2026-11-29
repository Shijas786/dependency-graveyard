import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { encodeShareState, decodeShareState } from '../share.ts';
import type { ShareState } from '../types.ts';

// ---------------------------------------------------------------------------
// Unit tests — encodeShareState / decodeShareState
// ---------------------------------------------------------------------------

describe('encodeShareState / decodeShareState', () => {
  it('round-trips a github mode state', () => {
    const state: ShareState = {
      mode: 'github',
      githubUrl: 'https://github.com/facebook/react',
    };
    const encoded = encodeShareState(state);
    const decoded = decodeShareState(encoded);
    expect(decoded).toEqual(state);
  });

  it('round-trips a content mode state', () => {
    const state: ShareState = {
      mode: 'content',
      contentHash: 'abc123',
      compressedContent: 'eJyrVkrNS8kvyklRslIqS8wpULJSSkvMS87PA',
    };
    const encoded = encodeShareState(state);
    const decoded = decodeShareState(encoded);
    expect(decoded).toEqual(state);
  });

  it('round-trips a github state with Unicode characters in URL', () => {
    const state: ShareState = {
      mode: 'github',
      githubUrl: 'https://github.com/owner/résumé-tools',
    };
    const encoded = encodeShareState(state);
    const decoded = decodeShareState(encoded);
    expect(decoded).toEqual(state);
  });

  it('returns null for empty string', () => {
    expect(decodeShareState('')).toBeNull();
  });

  it('returns null for whitespace string', () => {
    expect(decodeShareState('   ')).toBeNull();
  });

  it('returns null for a fragment that is not valid Base64', () => {
    expect(decodeShareState('!!!invalid!!!')).toBeNull();
  });

  it('returns null for valid Base64 that is not valid JSON', () => {
    // Encode "not json" in URL-safe base64
    const notJson = btoa('not json').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeShareState(notJson)).toBeNull();
  });

  it('returns null for valid JSON that is not a valid ShareState (wrong mode)', () => {
    const wrongMode = btoa(JSON.stringify({ mode: 'unknown' }))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeShareState(wrongMode)).toBeNull();
  });

  it('returns null for a github mode state missing githubUrl', () => {
    const noUrl = btoa(JSON.stringify({ mode: 'github' }))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeShareState(noUrl)).toBeNull();
  });

  it('strips a leading # from the fragment', () => {
    const state: ShareState = { mode: 'github', githubUrl: 'https://github.com/a/b' };
    const encoded = encodeShareState(state);
    const withHash = '#' + encoded;
    const decoded = decodeShareState(withHash);
    expect(decoded).toEqual(state);
  });

  it('the encoded string is URL-safe (no +, /, or = chars)', () => {
    const state: ShareState = {
      mode: 'content',
      contentHash: 'abc123def456',
      compressedContent: 'some+content/with=special',
    };
    const encoded = encodeShareState(state);
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');
  });

  it('content mode round-trip with large content', () => {
    const state: ShareState = {
      mode: 'content',
      contentHash: 'x'.repeat(64),
      compressedContent: 'y'.repeat(500),
    };
    const decoded = decodeShareState(encodeShareState(state));
    expect(decoded).toEqual(state);
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Arbitrary ShareState */
const arbShareState: fc.Arbitrary<ShareState> = fc.oneof(
  // github mode
  fc.record({
    mode: fc.constant('github' as const),
    githubUrl: fc.webUrl(),
  }),
  // content mode
  fc.record({
    mode: fc.constant('content' as const),
    contentHash: fc.hexaString({ minLength: 8, maxLength: 64 }),
    compressedContent: fc.string({ minLength: 1, maxLength: 500 }),
  })
);

// Feature: dependency-graveyard, Property P9: Share codec round-trips
describe('P9 — share codec round-trips', () => {
  it('decodeShareState(encodeShareState(state)) deeply equals state', () => {
    fc.assert(
      fc.property(arbShareState, (state) => {
        const encoded = encodeShareState(state);
        const decoded = decodeShareState(encoded);
        if (decoded === null) return false;
        return (
          decoded.mode === state.mode &&
          (state.mode === 'github'
            ? decoded.githubUrl === state.githubUrl
            : decoded.contentHash === state.contentHash &&
              decoded.compressedContent === state.compressedContent)
        );
      }),
      { numRuns: 100 }
    );
  });
});
