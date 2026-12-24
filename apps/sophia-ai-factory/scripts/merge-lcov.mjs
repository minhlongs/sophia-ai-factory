#!/usr/bin/env node
/**
 * Deterministic LCOV shard merger for parallel Vitest CI runs.
 *
 * Parses one or more LCOV files, sums DA (line) and BRDA (branch) hit counts
 * per SF (source file), and writes a single deterministic LCOV report compatible
 * with `scripts/check-diff-coverage.mjs`.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Parse and merge an array of LCOV text payloads into one deterministic LCOV string.
 * @param {string[]} payloads
 * @returns {string}
 */
export function mergeLcovContents(payloads) {
  if (!Array.isArray(payloads) || payloads.length === 0) {
    throw new Error('At least one LCOV payload is required');
  }

  /** @type {Map<string, { lines: Map<number, number>, branches: Map<string, { line: number, block: string, branch: string, taken: number | null }> }>} */
  const files = new Map();

  for (let i = 0; i < payloads.length; i++) {
    const raw = payloads[i];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      throw new Error(`LCOV payload at index ${i} is empty`);
    }

    let current = null;
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith('SF:')) {
        const filePath = line.slice(3);
        if (!filePath) {
          current = null;
          continue;
        }
        let entry = files.get(filePath);
        if (!entry) {
          entry = { lines: new Map(), branches: new Map() };
          files.set(filePath, entry);
        }
        current = entry;
      } else if (current && line.startsWith('DA:')) {
        const parts = line.slice(3).split(',');
        if (!parts[0] || !parts[1]) continue;
        const lineNum = Number(parts[0]);
        const hits = Number(parts[1]);
        if (!Number.isInteger(lineNum) || lineNum <= 0 || !Number.isFinite(hits) || hits < 0) continue;
        current.lines.set(lineNum, (current.lines.get(lineNum) ?? 0) + hits);
      } else if (current && line.startsWith('BRDA:')) {
        const parts = line.slice(5).split(',');
        if (parts.length < 4 || !parts[0] || !parts[3]) continue;
        const lineNum = Number(parts[0]);
        const block = parts[1];
        const branch = parts[2];
        const takenRaw = parts[3];
        if (!Number.isInteger(lineNum) || lineNum <= 0) continue;

        const taken = takenRaw === '-' ? null : Number(takenRaw);
        if (taken !== null && (!Number.isFinite(taken) || taken < 0)) continue;

        const key = `${lineNum},${block},${branch}`;
        const prev = current.branches.get(key);
        if (!prev) {
          current.branches.set(key, { line: lineNum, block, branch, taken });
        } else if (taken !== null) {
          prev.taken = (prev.taken ?? 0) + taken;
        }
      } else if (line === 'end_of_record') {
        current = null;
      }
    }
  }

  if (files.size === 0) {
    throw new Error('No SF: source file records found in provided LCOV inputs');
  }

  const out = [];
  const sortedPaths = [...files.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  for (const filePath of sortedPaths) {
    const entry = files.get(filePath);
    out.push('TN:');
    out.push(`SF:${filePath}`);

    const sortedLines = [...entry.lines.entries()].sort((a, b) => a[0] - b[0]);
    let linesHit = 0;
    for (const [lineNum, hits] of sortedLines) {
      out.push(`DA:${lineNum},${hits}`);
      if (hits > 0) linesHit++;
    }
    out.push(`LF:${sortedLines.length}`);
    out.push(`LH:${linesHit}`);

    const sortedBranches = [...entry.branches.values()].sort((a, b) => {
      if (a.line !== b.line) return a.line - b.line;
      if (a.block !== b.block) return a.block < b.block ? -1 : 1;
      return a.branch < b.branch ? -1 : a.branch > b.branch ? 1 : 0;
    });
    let branchesHit = 0;
    for (const b of sortedBranches) {
      const takenStr = b.taken === null ? '-' : String(b.taken);
      out.push(`BRDA:${b.line},${b.block},${b.branch},${takenStr}`);
      if (b.taken !== null && b.taken > 0) branchesHit++;
    }
    out.push(`BRF:${sortedBranches.length}`);
    out.push(`BRH:${branchesHit}`);
    out.push('end_of_record');
  }

  return `${out.join('\n')}\n`;
}

/**
 * Read multiple LCOV files from disk, merge them, and write the merged output.
 * @param {string[]} inputPaths
 * @param {string} outputPath
 * @returns {Promise<{ filesMerged: number, inputCount: number, outputPath: string }>}
 */
export async function mergeLcovFiles(inputPaths, outputPath) {
  if (!outputPath || !outputPath.trim()) {
    throw new Error('Output path (--out) is required');
  }
  if (!Array.isArray(inputPaths) || inputPaths.length === 0) {
    throw new Error('At least one input LCOV file path is required');
  }

  const payloads = await Promise.all(
    inputPaths.map(async (inputPath) => {
      const resolved = resolve(inputPath);
      const content = await readFile(resolved, 'utf8');
      if (content.trim().length === 0) {
        throw new Error(`Input LCOV file is empty: ${inputPath}`);
      }
      return content;
    }),
  );

  const merged = mergeLcovContents(payloads);
  const resolvedOut = resolve(outputPath);
  await mkdir(dirname(resolvedOut), { recursive: true });
  await writeFile(resolvedOut, merged, 'utf8');

  const filesMerged = (merged.match(/^SF:/gm) ?? []).length;
  return { filesMerged, inputCount: inputPaths.length, outputPath: resolvedOut };
}

function parseCliArgs(argv) {
  let outputPath = '';
  const inputs = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' || arg === '-o') {
      outputPath = argv[++i] ?? '';
    } else if (arg.startsWith('--out=')) {
      outputPath = arg.slice('--out='.length);
    } else {
      inputs.push(arg);
    }
  }
  return { outputPath, inputs };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { outputPath, inputs } = parseCliArgs(process.argv.slice(2));
  mergeLcovFiles(inputs, outputPath)
    .then(({ filesMerged, inputCount, outputPath: out }) => {
      console.log(`Merged ${inputCount} LCOV shards (${filesMerged} source files) -> ${out}`);
    })
    .catch((err) => {
      console.error(`FAIL merge-lcov: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
