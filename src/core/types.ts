// All shared types for Dependency Graveyard
// src/core/types.ts — no DOM, no React, no fetch globals

/** Injected HTTP client — zero global fetch references in core */
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Result type for all fallible core operations */
export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

/** Severity of a CVE, derived from CVSS score */
export type CveSeverity = 'critical' | 'high' | 'medium' | 'low';

/** A single CVE record from OSV */
export interface CveRecord {
  id: string;             // e.g. "GHSA-xxxx-xxxx-xxxx"
  summary: string;
  severity: CveSeverity;
  cvssScore: number | null;
  osvUrl: string;         // "https://osv.dev/vulnerability/<id>"
}

/** Raw npm packument fields we care about */
export interface PackumentSummary {
  name: string;
  latestVersion: string;
  lastPublishDate: Date;         // from time.modified
  installedVersionDeprecated: string | null; // deprecated field for installed ver
  allVersionDates: Record<string, Date>;     // version → publish date
  deprecatedVersions: Record<string, string>; // version → deprecation message
}

/** All health data for one package, collected from all APIs */
export interface PackageFacts {
  name: string;
  installedVersion: string;      // stripped from package.json version spec
  latestVersion: string;
  lastPublishDate: Date;
  weeklyDownloads: number | null;
  deprecationMessage: string | null;
  cves: CveRecord[];
  majorsBehind: number;
}

/** A package entry extracted from package.json */
export interface ManifestEntry {
  name: string;
  versionSpec: string;
  isDev: boolean;
}

/** Fully parsed and validated package.json */
export interface ParsedManifest {
  entries: ManifestEntry[];
  skipped: Array<{ name: string; reason: string }>;
  truncated: boolean;
  originalCount: number;
}

/** The five creature kinds plus unknown */
export type CreatureKind =
  | 'tombstone'
  | 'zombie'
  | 'vampire'
  | 'ghost'
  | 'lantern'
  | 'unknown';

/** Classification result for one package */
export interface Classification {
  primaryKind: CreatureKind;
  /** All conditions matched, ordered by display priority (highest threat first) */
  matchedConditions: Array<{
    kind: CreatureKind;
    detail: string; // human-readable reason
  }>;
  /** Ghost-specific: how many majors behind */
  majorsBehind: number;
  /** Vampire-specific: highest severity among all CVEs */
  topSeverity: CveSeverity | null;
}

/** A fully classified package — the unit the UI and MCP work with */
export interface Creature {
  name: string;
  installedVersion: string;
  latestVersion: string;
  lastPublishDate: Date | null;
  weeklyDownloads: number | null;
  deprecationMessage: string | null;
  cves: CveRecord[];
  classification: Classification;
  fetchError: string | null; // non-null iff primaryKind === 'unknown'
  isDev: boolean;
}

/** The full output of one scan */
export interface GraveyardReport {
  creatures: Creature[];
  hauntingScore: number;         // integer [0, 100]
  scannedAt: Date;
  totalPackages: number;
  unknownCount: number;
}

/** Error codes */
export type AppErrorCode =
  | 'PARSE_ERROR'
  | 'NO_DEPENDENCIES'
  | 'FETCH_TIMEOUT'
  | 'FETCH_RATE_LIMITED'
  | 'FETCH_SERVER_ERROR'
  | 'FETCH_NETWORK_ERROR'
  | 'GITHUB_NOT_FOUND'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_VERSION_SPEC';

export interface AppError {
  code: AppErrorCode;
  message: string;
  packageName?: string;
}

/** Shareable URL state */
export interface ShareState {
  mode: 'github' | 'content';
  githubUrl?: string;
  contentHash?: string;
  compressedContent?: string;
}

/** Input to the score calculator */
export type ScoreInput = Pick<Creature, 'classification'>[];
