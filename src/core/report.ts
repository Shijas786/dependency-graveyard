// src/core/report.ts
// Markdown death certificate generator.
// Pure function — no DOM, no React, no fetch globals.

import type { GraveyardReport, Creature } from './types.ts';
import { getSuggestedReplacement } from './replacements.ts';

/**
 * Generates a Markdown death certificate for a GraveyardReport.
 * Every creature (including Unknown) appears exactly once.
 */
export function generateDeathCertificate(report: GraveyardReport): string {
  const lines: string[] = [];
  const scanDate = report.scannedAt.toISOString().split('T')[0]!;

  // --- Header ---
  lines.push('# 🪦 Dependency Graveyard — Death Certificate');
  lines.push('');
  lines.push(`**Scan date:** ${scanDate}`);
  lines.push(`**Haunting score:** ${report.hauntingScore}/100`);
  lines.push(`**Total packages scanned:** ${report.totalPackages}`);
  lines.push(`**Unknown (fetch failed):** ${report.unknownCount}`);
  lines.push('');

  // --- Summary table ---
  lines.push('## Summary');
  lines.push('');
  lines.push('| Package | Type | Status | Downloads/wk | Latest | Majors Behind |');
  lines.push('|---------|------|--------|-------------|--------|--------------|');

  for (const creature of report.creatures) {
    const kind = creature.classification.primaryKind;
    const downloads = creature.weeklyDownloads != null
      ? creature.weeklyDownloads.toLocaleString()
      : 'N/A';
    const majors = kind === 'ghost' ? String(creature.classification.majorsBehind) : '—';
    const status = creatureStatusSummary(creature);
    lines.push(
      `| \`${creature.name}\` | ${capitalize(kind)} | ${status} | ${downloads} | ${creature.latestVersion} | ${majors} |`
    );
  }

  lines.push('');

  // --- Per-package sections ---
  lines.push('## Package Details');
  lines.push('');

  for (const creature of report.creatures) {
    lines.push(...formatCreatureSection(creature));
    lines.push('');
  }

  return lines.join('\n');
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Neutralises Markdown control characters in publisher-controlled strings
 * (deprecation messages, advisory summaries) so a package author cannot
 * inject links or forged formatting into an exported death certificate.
 */
function escapeMarkdown(text: string): string {
  return text
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\`*_[\]()<>#|~^]/g, (ch) => '\\' + ch);
}


function creatureStatusSummary(creature: Creature): string {
  const kind = creature.classification.primaryKind;
  switch (kind) {
    case 'zombie':
      return '⚠️ Deprecated';
    case 'vampire':
      return `🩸 CVEs (${creature.cves.length})`;
    case 'tombstone':
      return '💀 Dead';
    case 'ghost':
      return `👻 ${creature.classification.majorsBehind} major(s) behind`;
    case 'lantern':
      return '🏮 Healthy';
    case 'unknown':
      return '❓ Unknown (fetch failed)';
  }
}

function formatCreatureSection(creature: Creature): string[] {
  const lines: string[] = [];
  const kind = creature.classification.primaryKind;
  const icon = kindIcon(kind);

  lines.push(`### ${icon} \`${creature.name}\``);
  lines.push('');
  lines.push(`- **Type:** ${capitalize(kind)}`);
  lines.push(`- **Installed version:** ${creature.installedVersion}`);
  lines.push(`- **Latest version:** ${creature.latestVersion}`);

  if (creature.lastPublishDate != null) {
    lines.push(`- **Last published:** ${creature.lastPublishDate.toISOString().split('T')[0]}`);
  }

  if (creature.weeklyDownloads != null) {
    lines.push(`- **Weekly downloads:** ${creature.weeklyDownloads.toLocaleString()}`);
  }

  // All matched conditions
  if (creature.classification.matchedConditions.length > 0) {
    lines.push('');
    lines.push('**Matched conditions:**');
    for (const cond of creature.classification.matchedConditions) {
      lines.push(`- ${capitalize(cond.kind)}: ${escapeMarkdown(cond.detail)}`);
    }
  }

  // Deprecation message
  if (creature.deprecationMessage) {
    lines.push('');
    lines.push(`**Deprecation message:** ${escapeMarkdown(creature.deprecationMessage)}`);
  }

  // CVEs
  if (creature.cves.length > 0) {
    lines.push('');
    lines.push('**CVEs:**');
    lines.push('');
    lines.push('| ID | Summary | Severity | CVSS | Link |');
    lines.push('|----|---------|----------|------|------|');
    for (const cve of creature.cves) {
      const cvss = cve.cvssScore != null ? cve.cvssScore.toFixed(1) : 'N/A';
      lines.push(
        `| ${cve.id} | ${escapeMarkdown(cve.summary)} | ${capitalize(cve.severity)} | ${cvss} | [osv.dev](${cve.osvUrl}) |`
      );
    }
  }

  // Ghost: majors behind
  if (kind === 'ghost' && creature.classification.majorsBehind > 0) {
    lines.push('');
    lines.push(`**Versions behind:** ${creature.classification.majorsBehind} major version(s)`);
  }

  // Unknown fetch error
  if (kind === 'unknown' && creature.fetchError) {
    lines.push('');
    lines.push(`**Fetch error:** ${creature.fetchError}`);
  }

  // Resurrection ritual
  lines.push('');
  lines.push('**Resurrection ritual:**');
  lines.push('');
  const replacement = getSuggestedReplacement(creature.name);
  if (replacement) {
    lines.push(`> Suggested replacement: \`${replacement}\``);
    lines.push('');
    lines.push('```sh');
    lines.push(`npm install ${replacement}`);
    lines.push('```');
  } else {
    lines.push('```sh');
    lines.push(`npm install ${creature.name}@latest`);
    lines.push('```');
  }

  return lines;
}

function kindIcon(kind: string): string {
  switch (kind) {
    case 'zombie':    return '🧟';
    case 'vampire':   return '🧛';
    case 'tombstone': return '🪦';
    case 'ghost':     return '👻';
    case 'lantern':   return '🏮';
    default:          return '❓';
  }
}
