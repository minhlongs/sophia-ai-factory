#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const OUT = resolve(ROOT, 'plans/reports/phoenix-implementation-manifest-sha256.json');
mkdirSync(resolve(ROOT, 'plans/reports'), { recursive: true });

const raw = execSync('git status --porcelain -uall', { encoding: 'utf8', cwd: resolve(ROOT, '../..') });
const files = raw
  .split('\n')
  .filter(Boolean)
  .map((line) => ({ status: line.slice(0, 2).trim(), path: line.slice(3).trim() }))
  .filter((f) => !f.path.includes('.env') && !f.path.endsWith('.key'));

const repoRoot = resolve(ROOT, '../..');
const entries = [];
const agg = createHash('sha256');

for (const f of files.sort((a, b) => a.path.localeCompare(b.path))) {
  const abs = resolve(repoRoot, f.path);
  try {
    if (!statSync(abs).isFile()) continue;
    const sha256 = createHash('sha256').update(readFileSync(abs)).digest('hex');
    entries.push({ status: f.status, path: f.path, sha256 });
    agg.update(`${f.status}:${f.path}:${sha256}\n`);
  } catch {
    // skip deleted
  }
}

const snapshotSha256 = agg.digest('hex');
const manifest = {
  generatedAt: new Date().toISOString(),
  baseHeadSha: execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: repoRoot }).trim(),
  branch: execSync('git branch --show-current', { encoding: 'utf8', cwd: repoRoot }).trim(),
  totalFiles: entries.length,
  snapshotSha256,
  entries,
};

writeFileSync(OUT, JSON.stringify(manifest, null, 2), 'utf8');
process.stdout.write(`Manifest written: ${entries.length} files | snapshotSha256=${snapshotSha256}\n`);
