// mcp/tools/autopsy.ts
// autopsy MCP tool — returns the full autopsy report for a single package.
// Imports only from src/core; no React, no DOM, no src/ui.

import { fetchPackument } from '../../src/core/registry.ts';
import { fetchWeeklyDownloads } from '../../src/core/downloads.ts';
import { fetchVulnerabilities } from '../../src/core/osv.ts';
import { majorsBehind, stripRange } from '../../src/core/semver.ts';
import { classifyPackage } from '../../src/core/classify.ts';
import { getSuggestedReplacement } from '../../src/core/replacements.ts';
import type { Fetcher, PackageFacts } from '../../src/core/types.ts';

export const AUTOPSY_TOOL_SCHEMA = {
  name: 'autopsy',
  description:
    'Fetch and return a detailed autopsy report for a single npm package at a ' +
    'specific installed version. Includes classification (creature kind), CVEs, ' +
    'deprecation status, weekly downloads, versions behind, and resurrection ritual.',
  inputSchema: {
    type: 'object' as const,
    properties: {
      packageName: {
        type: 'string',
        description: 'npm package name, e.g. "moment"',
      },
      installedVersion: {
        type: 'string',
        description: 'Installed version spec or exact version, e.g. "^2.29.1" or "2.29.1"',
      },
    },
    required: ['packageName', 'installedVersion'],
  },
};

/**
 * Execute the autopsy tool.
 * Returns a detailed JSON autopsy report for one package.
 */
export async function runAutopsy(
  args: Record<string, unknown>,
  fetcher: Fetcher
): Promise<{ content: Array<{ type: 'text'; text: string }> }> {
  const packageName = args['packageName'];
  const versionSpec = args['installedVersion'];

  if (typeof packageName !== 'string' || packageName.trim() === '') {
    return errorResponse('packageName must be a non-empty string');
  }
  if (typeof versionSpec !== 'string' || versionSpec.trim() === '') {
    return errorResponse('installedVersion must be a non-empty string');
  }

  const installedVersion = stripRange(versionSpec) ?? versionSpec;

  // Fetch packument
  const packumentResult = await fetchPackument(packageName, fetcher);
  if (!packumentResult.ok) {
    return errorResponse(
      `Failed to fetch npm data for ${packageName}: ${packumentResult.error.message}`
    );
  }
  const p = packumentResult.value;
  const latestVersion = p.latestVersion;
  const majors = majorsBehind(installedVersion, latestVersion);

  // Fetch downloads (non-fatal)
  const dlResult = await fetchWeeklyDownloads(packageName, fetcher);
  const weeklyDownloads = dlResult.ok ? dlResult.value : null;

  // Fetch CVEs (non-fatal)
  const osvResult = await fetchVulnerabilities(
    [{ name: packageName, version: installedVersion }],
    fetcher
  );
  const cves = osvResult.ok
    ? (osvResult.value.get(`${packageName}@${installedVersion}`) ?? [])
    : [];

  const facts: PackageFacts = {
    name: packageName,
    installedVersion,
    latestVersion,
    lastPublishDate: p.lastPublishDate,
    weeklyDownloads,
    deprecationMessage: p.deprecatedVersions[installedVersion] ?? null,
    cves,
    majorsBehind: majors,
  };

  const classification = classifyPackage(facts);
  const replacement = getSuggestedReplacement(packageName);

  const report = {
    name: facts.name,
    installedVersion: facts.installedVersion,
    latestVersion: facts.latestVersion,
    lastPublishDate: facts.lastPublishDate.toISOString(),
    weeklyDownloads: facts.weeklyDownloads,
    deprecationMessage: facts.deprecationMessage,
    majorsBehind: facts.majorsBehind,
    cves: facts.cves.map(c => ({
      id: c.id,
      summary: c.summary,
      severity: c.severity,
      cvssScore: c.cvssScore,
      osvUrl: c.osvUrl,
    })),
    classification: {
      primaryKind: classification.primaryKind,
      matchedConditions: classification.matchedConditions,
      topSeverity: classification.topSeverity,
    },
    resurrectionRitual: replacement
      ? { replacement, command: `npm install ${replacement}` }
      : { replacement: null, command: `npm install ${packageName}@latest` },
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(report, null, 2),
      },
    ],
  };
}

function errorResponse(message: string): { content: Array<{ type: 'text'; text: string }> } {
  return {
    content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
  };
}
