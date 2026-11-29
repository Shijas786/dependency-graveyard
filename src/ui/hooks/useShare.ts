// src/ui/hooks/useShare.ts
// Syncs ShareState to/from window.location.hash.

import { useEffect, useCallback } from 'react';
import { encodeShareState, decodeShareState } from '../../core/share.ts';
import type { ShareState } from '../../core/types.ts';

export function useShare(
  onRestore: (state: ShareState) => void
): {
  saveShare: (state: ShareState) => void;
  clearShare: () => void;
} {
  // On mount, decode the hash and restore state
  useEffect(() => {
    const hash = window.location.hash.slice(1); // strip leading #
    if (hash) {
      const state = decodeShareState(hash);
      if (state) {
        onRestore(state);
      }
    }
    // onRestore is intentionally excluded — we only run this on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveShare = useCallback((state: ShareState) => {
    const encoded = encodeShareState(state);
    window.location.hash = encoded;
  }, []);

  const clearShare = useCallback(() => {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  return { saveShare, clearShare };
}
