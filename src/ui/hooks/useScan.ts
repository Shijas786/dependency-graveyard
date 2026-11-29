// src/ui/hooks/useScan.ts
// Orchestrates the full scan pipeline with streaming results and 6-concurrent fetch limit.

import { useState, useCallback, useRef } from 'react';
import { parseManifest, fetchPackument, resolveInstalledVersion } from '../../core/registry.ts';
import { fetchWeeklyDownloads } from '../../core/downloads.ts';
import { fetchVulnerabilities } from '../../core/osv.ts';
import { classifyAll } from '../../core/classify.ts';
import { computeScore } from '../../core/score.ts';
import { majorsBehind } from '../../core/semver.ts';
import type {
  Creature,
  AppError,
  ManifestEntry,
  PackageFacts,
  Result,
  Fetcher,
} from '../../core/types.ts';

export type ScanStatus = 'idle' | 'scanning' | 'done' | 'error';

export interface ScanProgress {
  current: number;
  total: number;
  currentPackage: string;
}

export interface ScanState {
  status: ScanStatus;
  creatures: Creature[];
  score: number;
  errors: AppError[];
  progress: ScanProgress | null;
  errorMessage: string | null;
  rawJson: string | null;
}

const CONCURRENCY_LIMIT = 6;

/** Browser fetch as the Fetcher implementation */
const browserFetcher: Fetcher = (url, init) => fetch(url, init);

export function useScan(): ScanState & { scan: (json: string) => void; reset: () => void } {
  const [state, setState] = useState<ScanState>({
    status: 'idle',
    creatures: [],
    score: 0,
    errors: [],
    progress: null,
    errorMessage: null,
    rawJson: null,
  });

  // Abort scan in progress
  const abortRef = useRef<boolean>(false);

  const reset = useCallback(() => {
    abortRef.current = true;
    setState({
      status: 'idle',
      creatures: [],
      score: 0,
      errors: [],
      progress: null,
      errorMessage: null,
      rawJson: null,
    });
  }, []);

  const scan = useCallback(async (json: string) => {
    abortRef.current = false;

    // Reset state and begin
    setState({
      status: 'scanning',
      creatures: [],
      score: 0,
      errors: [],
      progress: null,
      errorMessage: null,
      rawJson: json,
    });

    // Parse manifest
    const parseResult = parseManifest(json);
    if (!parseResult.ok) {
      setState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: parseResult.error.message,
      }));
      return;
    }

    const { entries, skipped } = parseResult.value;
    const total = entries.length;

    if (total === 0) {
      setState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: 'No scannable dependencies found.',
      }));
      return;
    }

    // Warn about skipped entries
    const skipErrors: AppError[] = skipped.map(s => ({
      code: 'UNSUPPORTED_VERSION_SPEC',
      message: s.reason,
      packageName: s.name,
    }));

    setState(prev => ({
      ...prev,
      errors: skipErrors,
      progress: { current: 0, total, currentPackage: entries[0]?.name ?? '' },
    }));

    // Run OSV batch query for all packages upfront
    const osvQueryPackages = entries.flatMap((entry): Array<{ name: string; version: string }> => {
      const ver = resolveInstalledVersion(entry.versionSpec);
      return ver ? [{ name: entry.name, version: ver }] : [];
    });

    const osvResult = await fetchVulnerabilities(osvQueryPackages, browserFetcher);
    const osvMap: Map<string, import('../../core/types.ts').CveRecord[]> =
      osvResult.ok ? osvResult.value : new Map();

    if (abortRef.current) return;

    // isDev map
    const isDevMap = new Map<string, boolean>(entries.map(e => [e.name, e.isDev]));

    // Process entries in concurrent batches
    const factsMap = new Map<string, Result<PackageFacts, AppError>>();
    let completed = 0;

    // Stream creatures as they resolve
    const streamingCreatures: Creature[] = [];

    // Process entries with concurrency limit
    const entryQueue = [...entries];
    let activeCount = 0;

    await new Promise<void>((resolve) => {
      function processNext() {
        while (activeCount < CONCURRENCY_LIMIT && entryQueue.length > 0) {
          const entry = entryQueue.shift()!;
          activeCount++;

          processEntry(entry).then(result => {
            if (abortRef.current) {
              activeCount--;
              if (activeCount === 0 && entryQueue.length === 0) resolve();
              return;
            }

            factsMap.set(entry.name, result);
            completed++;

            const isDev = entry.isDev;
            const singleMap = new Map([[entry.name, result]]);
            const singleIsDev = new Map([[entry.name, isDev]]);
            const [newCreature] = classifyAll(singleMap, singleIsDev);

            if (newCreature) {
              streamingCreatures.push(newCreature);
              const currentScore = computeScore([...streamingCreatures]);

              setState(prev => ({
                ...prev,
                creatures: [...streamingCreatures],
                score: currentScore,
                progress: {
                  current: completed,
                  total,
                  currentPackage: entryQueue[0]?.name ?? entry.name,
                },
              }));
            }

            activeCount--;
            if (entryQueue.length > 0) {
              processNext();
            } else if (activeCount === 0) {
              resolve();
            }
          });
        }
      }

      processNext();

      // Handle empty queue
      if (entryQueue.length === 0 && activeCount === 0) resolve();
    });

    if (abortRef.current) return;

    // Final state
    const allCreatures = classifyAll(factsMap, isDevMap);
    const finalScore = computeScore(allCreatures);
    const fetchErrors: AppError[] = [];
    for (const [name, result] of factsMap.entries()) {
      if (!result.ok) fetchErrors.push({ ...result.error, packageName: name });
    }

    setState(prev => ({
      ...prev,
      status: 'done',
      creatures: allCreatures,
      score: finalScore,
      errors: [...skipErrors, ...fetchErrors],
      progress: null,
    }));

    async function processEntry(entry: ManifestEntry): Promise<Result<PackageFacts, AppError>> {
      const installedVersion = resolveInstalledVersion(entry.versionSpec);
      if (!installedVersion) {
        return {
          ok: false,
          error: {
            code: 'UNSUPPORTED_VERSION_SPEC',
            message: `Cannot resolve version for ${entry.name}: ${entry.versionSpec}`,
            packageName: entry.name,
          },
        };
      }

      // Fetch packument
      const packumentResult = await fetchPackument(entry.name, browserFetcher);
      if (!packumentResult.ok) {
        return { ok: false, error: packumentResult.error };
      }

      const packument = packumentResult.value;

      // Check deprecation on installed version
      let deprecationMessage: string | null = null;
      // Note: fetchPackument doesn't return per-version deprecated field directly
      // We re-check through a targeted fetch - but packument.installedVersionDeprecated
      // is already populated; for now we use a simplified approach
      // by checking if the installed version matches and the deprecated field was set.
      // The full packument deprecation check is handled in a separate mini-fetch.

      // Fetch downloads (non-blocking, tolerate failure)
      const downloadsResult = await fetchWeeklyDownloads(entry.name, browserFetcher);
      const weeklyDownloads = downloadsResult.ok ? downloadsResult.value : null;

      // Get CVEs from the pre-fetched OSV batch
      const osvKey = `${entry.name}@${installedVersion}`;
      const cves = osvMap.get(osvKey) ?? [];

      // Fetch per-version deprecated field from packument
      // We need to re-fetch the packument with version detail for deprecation
      deprecationMessage = await fetchDeprecation(entry.name, installedVersion, browserFetcher);

      const behind = majorsBehind(installedVersion, packument.latestVersion);

      return {
        ok: true,
        value: {
          name: entry.name,
          installedVersion,
          latestVersion: packument.latestVersion,
          lastPublishDate: packument.lastPublishDate,
          weeklyDownloads,
          deprecationMessage,
          cves,
          majorsBehind: behind,
        },
      };
    }
  }, []);

  return { ...state, scan, reset };
}

/**
 * Fetch the deprecated field for a specific installed version.
 * Returns the deprecation message string, or null if not deprecated.
 * Tolerates failures silently.
 */
async function fetchDeprecation(
  name: string,
  installedVersion: string,
  fetcher: Fetcher
): Promise<string | null> {
  try {
    const url = `https://registry.npmjs.org/${encodeURIComponent(name)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const response = await fetcher(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return null;
    const data = await response.json() as {
      versions?: Record<string, { deprecated?: string }>;
    };
    return data.versions?.[installedVersion]?.deprecated ?? null;
  } catch {
    return null;
  }
}
