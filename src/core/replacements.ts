// src/core/replacements.ts
// Curated replacement map for well-known deprecated/abandoned packages.
// Add entries here as new packages go abandoned.

/**
 * Maps a deprecated/abandoned package name to its recommended replacement.
 * Values are the replacement package name (passed to `npm install`).
 */
const REPLACEMENT_MAP: Record<string, string> = {
  // Deprecated HTTP clients
  'request': 'got',
  'node-fetch': 'native fetch (Node 18+) or undici',
  'axios': 'ky',          // axios is still maintained but ky is lighter
  'superagent': 'got',

  // Date/time libraries with better alternatives
  'moment': 'date-fns',
  'moment-timezone': 'date-fns-tz',

  // Crypto / security
  'md5': 'crypto (built-in)',
  'sha.js': 'crypto (built-in)',

  // Utilities replaced by native JS
  'lodash': 'native ES2022+ or radash',
  'underscore': 'lodash or native ES2022+',
  'q': 'native Promise',
  'bluebird': 'native Promise',
  'async': 'native async/await',
  'co': 'native async/await',

  // Build tooling
  'uglify-js': 'esbuild',
  'uglifyjs': 'esbuild',
  'webpack': 'vite',
  'grunt': 'npm scripts',
  'gulp': 'npm scripts',
  'bower': 'npm',

  // Testing
  'jasmine': 'vitest',
  'mocha': 'vitest',
  'chai': 'vitest (built-in expect)',
  'sinon': 'vitest (vi.fn / vi.spyOn)',

  // Misc deprecated packages
  'left-pad': 'String.prototype.padStart (native)',
  'is-promise': 'native instanceof Promise',
  'mkdirp': 'fs.mkdirSync (built-in)',
  'rimraf': 'fs.rmSync (built-in)',
  'uuid': 'crypto.randomUUID() (native)',
  'colors': 'chalk',
  'color': 'chalk',
  'querystring': 'URLSearchParams (native)',
  'url': 'URL (native)',
  'path-browserify': 'path (Node built-in)',
};

/**
 * Returns the curated replacement package name for a given package, or null
 * if no replacement is catalogued.
 */
export function getSuggestedReplacement(packageName: string): string | null {
  return REPLACEMENT_MAP[packageName] ?? null;
}
