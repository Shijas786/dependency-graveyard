// mcp/tools/exhume.ts
// exhume_dependencies MCP tool — classifies all packages in a package.json.
// Imports only from src/core; no React, no DOM, no src/ui.

import { parseManifest, fetchPackument } from '../../src/core/registry.ts';
import { fetchWeeklyDownloads } from '../../src/core/downloads.ts';
import { fetchVulnerabilities } from '../../src/core/osv.ts';
import { majorsBehind, stripRange } from '../../src/core/semver.ts';
import { classifyAll } from '../../src/core/classify.ts';
import { computeScore } from '../../src/core/score.ts';
import type {
  Fetcher,
  PackageFacts,
  AppError,
  Result,
  GraveyardReport,
} from '../../src/core/types.ts';

export const EXHUME_TOOL_SCHEMA = {
  name: 'exhume_dependencies',
  description:
    'Parse a package.json string and classify every npm dependency as a creature ' +
    '(Zombie, Vampire, Tombstone, Ghost, or Lantern) based on health data from ' +
    'npm registry, OSV vulnerability database, and npm download stats. ' +
    'Returns a full graveyard report with haunting score.',
  inputSchema: {
    type: 'object' as const,
    properties: {
      packageJson: {
        type: 'string',
        description: 'Raw text content of a package.json file.',
      },
    },
    required: ['packageJson'],
  },
};

/**
 * Execute the exhume_dependencies tool.
 * Fetches live data for every dependency and returns a GraveyardReport.
 */
export async function runExhume(
  args: Record<string, unknown>,
  fetcher: Fetcher
): Promise<{ content: Array<{ type: 'text'; text: string }> }> {
  const packageJson = args['packageJson'];
  if (typeof packageJson !== 'string') {
    return errorResponse('packageJson must be a string');
  }

  // Parse manifest
  const parseResult = parseManifest(packageJson);
  if (!parseResult.ok) {
    return errorResponse(`Failed to parse package.json: ${parseResult.error.message}`);
  }
  const manifest = parseResult.value;

  if (manifest.entries.length === 0) {
    return errorResponse('No scannable dependencies found in package.json');
  }

  const factsMap = new Map<string, Result<PackageFacts, AppError>>();
  const isDev = new Map<string, boolean>();

  // Collect OSV queries for batch
  const osvQueries: Array<{ name: string; version: string }> = [];

  // Step 1: Fetch packuments in parallel (groups of 10 to avoid flooding)
  const CONCURRENCY = 10;
  for (let i = 0; i < manifest.entries.length; i += CONCURRENCY) {
    const batch = manifest.entries.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async entry => {
        isDev.set(entry.name, entry.isDev);
        const installedVersion = stripRange(entry.versionSpec) ?? entry.versionSpec;

        const packumentResult = await fetchPackument(entry.name, fetcher);
        if (!packumentResult.ok) {
          factsMap.set(entry.name, packumentResult);
          return;
        }

        const p = packumentResult.value;
        const latestVersion = p.latestVersion;
        const majors = majorsBehind(installedVersion, latestVersion);

        // Gather for OSV batch
        osvQueries.push({ name: entry.name, version: installedVersion });

        // Temporarily store partial facts; CVEs filled after OSV batch
        factsMap.set(entry.name, {
          ok: true,
          value: {
            name: entry.name,
            installedVersion,
            latestVersion,
            lastPublishDate: p.lastPublishDate,
            weeklyDownloads: null, // filled below
            deprecationMessage: p.deprecatedVersions[installedVersion] ?? null,
            cves: [],
            majorsBehind: majors,
          },
        });
      })
    );
  }

  // Step 2: Fetch downloads in parallel
  await Promise.all(
    manifest.entries.map(async entry => {
      const existing = factsMap.get(entry.name);
      if (!existing?.ok) return;

      const dlResult = await fetchWeeklyDownloads(entry.name, fetcher);
      existing.value.weeklyDownloads = dlResult.ok ? dlResult.value : null;
    })
  );

  // Step 3: Batch OSV query
  if (osvQueries.length > 0) {
    const osvResult = await fetchVulnerabilities(osvQueries, fetcher);
    if (osvResult.ok) {
      for (const [key, cves] of osvResult.value.entries()) {
        const at = key.lastIndexOf('@');
        const name = at > 0 ? key.slice(0, at) : key;
        if (!name) continue;
        const existing = factsMap.get(name);
        if (existing?.ok) {
          existing.value.cves = cves;
        }
      }
    }
    // On OSV failure: leave cves as [] (non-fatal per error handling rules)
  }

  // Step 4: Classify
  const creatures = classifyAll(factsMap, isDev);
  const hauntingScore = computeScore(creatures);

  const report: GraveyardReport = {
    creatures,
    hauntingScore,
    scannedAt: new Date(),
    totalPackages: manifest.entries.length,
    unknownCount: creatures.filter(c => c.classification.primaryKind === 'unknown').length,
  };

  // Serialize report to JSON for the MCP response
  const summary = {
    hauntingScore: report.hauntingScore,
    totalPackages: report.totalPackages,
    unknownCount: report.unknownCount,
    scannedAt: report.scannedAt.toISOString(),
    creatures: report.creatures.map(c => ({
      name: c.name,
      kind: c.classification.primaryKind,
      installedVersion: c.installedVersion,
      latestVersion: c.latestVersion,
      majorsBehind: c.classification.majorsBehind,
      topSeverity: c.classification.topSeverity,
      weeklyDownloads: c.weeklyDownloads,
      deprecationMessage: c.deprecationMessage,
      cveCount: c.cves.length,
      fetchError: c.fetchError,
      isDev: c.isDev,
    })),
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(summary, null, 2),
      },
    ],
  };
}

function errorResponse(message: string): { content: Array<{ type: 'text'; text: string }> } {
  return {
    content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
  };
}
