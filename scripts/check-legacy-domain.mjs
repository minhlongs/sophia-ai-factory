#!/usr/bin/env node
/**
 * Deterministic anti-regression lint for retired legacy domain references.
 *
 * Scans canonical agent docs, rule files, package manifests, root/app scripts
 * (excluding `__tests__` and `docs/archive/`), and Wrangler configs for
 * `agencyos-openclaw`. Exits non-zero with `file:line` diagnostics if any
 * unallowlisted reference or bounded-allowlist overflow is found.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const LEGACY_TOKEN = 'agencyos-openclaw';

const SINGLE_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  'apps/sophia-ai-factory/CLAUDE.md',
  'apps/sophia-ai-factory/package.json',
];

const RECURSIVE_DIRS = [
  '.claude/rules',
  'apps/sophia-ai-factory/.claude/rules',
  'apps/sophia-ai-factory/scripts',
  'scripts',
];

const WRANGLER_DIR = 'apps/sophia-ai-factory';
const WRANGLER_PATTERN = /^wrangler.*\.toml$/;

/**
 * Strict, bounded allowlist for files that intentionally reference the retired
 * legacy domain. Every entry caps the maximum allowed matching lines.
 */
const ALLOWLIST = new Map([
  [
    'scripts/check-legacy-domain.mjs',
    {
      reason: 'Defines the retired legacy domain token and anti-regression lint',
      maxMatches: 2,
    },
  ],
  [
    'apps/sophia-ai-factory/scripts/lib/production-hosts.mjs',
    {
      reason: 'Retained in shared production host blocklist to prevent accidental targeting',
      maxMatches: 2,
    },
  ],
  [
    // TRACKED: https://github.com/minhlongs/sophia-ai-factory/issues/502
    'apps/sophia-ai-factory/scripts/pilot-invite-policy.mjs',
    {
      reason: 'Tied to legacy PILOT_CF_ACCOUNT_ID and PILOT_ACCESS_APP_ID until issue #502 closes',
      maxMatches: 2,
    },
  ],
]);

function normalizeRelPath(relPath) {
  return relPath.split(path.sep).join('/');
}

function isExcluded(relPath) {
  const normalized = normalizeRelPath(relPath);
  if (normalized.startsWith('docs/archive/') || normalized.includes('/docs/archive/')) {
    return true;
  }
  const segments = normalized.split('/');
  return segments.includes('__tests__');
}

function collectRecursiveFiles(relDir, out) {
  const absDir = path.join(REPO_ROOT, relDir);
  if (!fs.existsSync(absDir)) return;

  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.join(relDir, entry.name);
    if (isExcluded(childRel)) continue;

    if (entry.isDirectory()) {
      collectRecursiveFiles(childRel, out);
    } else if (entry.isFile()) {
      out.push(childRel);
    }
  }
}

function collectWranglerFiles(out) {
  const absDir = path.join(REPO_ROOT, WRANGLER_DIR);
  if (!fs.existsSync(absDir)) return;

  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (entry.isFile() && WRANGLER_PATTERN.test(entry.name)) {
      const relPath = path.join(WRANGLER_DIR, entry.name);
      if (!isExcluded(relPath)) {
        out.push(relPath);
      }
    }
  }
}

function collectTargetFiles() {
  const files = [];
  for (const rel of SINGLE_FILES) {
    if (!isExcluded(rel) && fs.existsSync(path.join(REPO_ROOT, rel))) {
      files.push(rel);
    }
  }
  for (const dir of RECURSIVE_DIRS) {
    collectRecursiveFiles(dir, files);
  }
  collectWranglerFiles(files);
  return [...new Set(files)].sort();
}

function main() {
  const targetFiles = collectTargetFiles();
  const violations = [];

  for (const relPath of targetFiles) {
    const normalized = normalizeRelPath(relPath);
    const absPath = path.join(REPO_ROOT, relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const lines = content.split(/\r?\n/);

    const fileMatches = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(LEGACY_TOKEN)) {
        fileMatches.push(`${normalized}:${i + 1}: ${lines[i].trim()}`);
      }
    }

    if (fileMatches.length === 0) continue;

    const allowEntry = ALLOWLIST.get(normalized);
    if (allowEntry) {
      if (fileMatches.length > allowEntry.maxMatches) {
        violations.push(
          `${normalized}: allowlist budget exceeded (${fileMatches.length} > max ${allowEntry.maxMatches}; reason: ${allowEntry.reason})`,
        );
        violations.push(...fileMatches);
      }
      continue;
    }

    violations.push(...fileMatches);
  }

  if (violations.length > 0) {
    console.error(
      `[check-legacy-domain] FAIL: found ${violations.length} reference(s) to retired domain "${LEGACY_TOKEN}":`,
    );
    for (const v of violations) {
      console.error(`  ${v}`);
    }
    process.exit(1);
  }

  console.log(
    `[check-legacy-domain] PASS: 0 references to "${LEGACY_TOKEN}" across ${targetFiles.length} file(s).`,
  );
}

main();
