#!/usr/bin/env node
/**
 * Deterministic anti-regression lint for retired legacy domain references.
 *
 * Scans canonical agent docs, rule files, harness scripts, and Wrangler configs
 * for `agencyos-openclaw` (excluding `docs/archive/`). Exits non-zero with
 * `file:line` diagnostics if any match is found.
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
];

const RECURSIVE_DIRS = [
  '.claude/rules',
  'apps/sophia-ai-factory/.claude/rules',
  'scripts/harness',
];

const WRANGLER_DIR = 'apps/sophia-ai-factory';
const WRANGLER_PATTERN = /^wrangler.*\.toml$/;

function isExcluded(relPath) {
  const normalized = relPath.split(path.sep).join('/');
  return normalized.startsWith('docs/archive/') || normalized.includes('/docs/archive/');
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
    const absPath = path.join(REPO_ROOT, relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(LEGACY_TOKEN)) {
        violations.push(`${relPath}:${i + 1}: ${lines[i].trim()}`);
      }
    }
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
