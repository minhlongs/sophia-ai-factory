#!/usr/bin/env node
/**
 * Bundle Size Analyzer — Turbopack/OpenNext build output
 *
 * Scans the .next build output and .open-next Cloudflare Worker artifacts
 * (.open-next/worker.js and handler.mjs) to report gzipped sizes, route budgets,
 * and Cloudflare Workers 10.0 MiB compressed upload budget alerts.
 * Reuses existing tooling (tsx + Node APIs) — no new dependencies.
 *
 * Usage: npx tsx scripts/perf/bundle-analyzer.ts [--json] [--threshold=N]
 *   --json       Output JSON report (for CI consumption)
 *   --threshold  Override 500KB gzipped route/chunk threshold (in KB)
 */
import { readdirSync, statSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, basename, relative, dirname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '../..');

export const BYTES_PER_MIB = 1024 * 1024;
export const WORKER_GZIP_WARNING_MIB = 9.5;
export const WORKER_GZIP_CRITICAL_MIB = 10.0;
export const WORKER_GZIP_WARNING_BYTES = Math.round(WORKER_GZIP_WARNING_MIB * BYTES_PER_MIB);
export const WORKER_GZIP_CRITICAL_BYTES = Math.round(WORKER_GZIP_CRITICAL_MIB * BYTES_PER_MIB);

export type WorkerBundleBudgetStatus = 'ok' | 'warning' | 'critical' | 'missing';

export interface ChunkInfo {
  filePath: string;
  relativePath: string;
  rawSize: number;
  gzSize: number;
}

export interface RouteReport {
  route: string;
  actionFiles: ChunkInfo[];
  totalRawSize: number;
  totalGzSize: number;
  exceedsThreshold: boolean;
}

export interface WorkerBundleBudgetReport {
  artifactPath: string;
  exists: boolean;
  rawBytes: number;
  gzBytes: number;
  rawMiB: number;
  gzMiB: number;
  warningMiB: number;
  criticalMiB: number;
  status: WorkerBundleBudgetStatus;
  message: string;
}

export interface BundleReport {
  timestamp: string;
  thresholdKB: number;
  routes: RouteReport[];
  clientChunks: ChunkInfo[];
  serverChunks: ChunkInfo[];
  totalClientChunks: number;
  totalServerChunks: number;
  totalClientGzKB: number;
  totalServerGzKB: number;
  cfWorkerBundle: { exists: boolean; rawMB: number; gzMB: number } | null;
  cfWorkerEntryBudget: WorkerBundleBudgetReport;
  violations: RouteReport[];
  oversizedServerChunks: ChunkInfo[];
  warnings: string[];
}

export interface BundleAnalyzerArgs {
  jsonOutput: boolean;
  thresholdKB: number;
  requireWorker: boolean;
}

export function parseBundleAnalyzerArgs(argv: readonly string[]): BundleAnalyzerArgs {
  let jsonOutput = false;
  let requireWorker = false;
  let thresholdKB = 500;
  let seenThreshold = false;

  for (const arg of argv) {
    if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--require-worker') {
      requireWorker = true;
    } else if (arg.startsWith('--threshold=')) {
      if (seenThreshold) {
        throw new Error('Duplicate --threshold flag is not allowed.');
      }
      seenThreshold = true;
      const rawValue = arg.slice('--threshold='.length);
      if (!/^\d+$/.test(rawValue)) {
        throw new Error('threshold must be a positive integer (in KB).');
      }
      const parsed = Number.parseInt(rawValue, 10);
      if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        throw new Error('threshold must be a positive integer (in KB).');
      }
      thresholdKB = parsed;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unsupported flag: ${arg}`);
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }

  return { jsonOutput, thresholdKB, requireWorker };
}

export function shouldFailBundleGate(
  report: Pick<BundleReport, 'violations' | 'cfWorkerEntryBudget'>,
  options: { requireWorker?: boolean; handlerStatus?: WorkerBundleBudgetStatus } = {},
): boolean {
  if (report.violations.length > 0) return true;
  if (report.cfWorkerEntryBudget.status === 'critical') return true;
  if (options.handlerStatus === 'critical') return true;
  if (options.requireWorker && report.cfWorkerEntryBudget.status === 'missing') return true;
  return false;
}

export function gzipSize(content: Buffer): number {
  return gzipSync(content).length;
}

export function formatSize(bytes: number): string {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safeBytes >= BYTES_PER_MIB) return `${(safeBytes / BYTES_PER_MIB).toFixed(2)} MiB`;
  if (safeBytes >= 1024) return `${(safeBytes / 1024).toFixed(1)} KiB`;
  return `${safeBytes} B`;
}

export function evaluateWorkerGzipBudget(
  gzBytes: number,
  rawBytes: number,
  artifactPath: string,
  options: { warningMiB?: number; criticalMiB?: number } = {},
): WorkerBundleBudgetReport {
  const warningMiB = options.warningMiB ?? WORKER_GZIP_WARNING_MIB;
  const criticalMiB = options.criticalMiB ?? WORKER_GZIP_CRITICAL_MIB;

  if (!Number.isFinite(gzBytes) || gzBytes < 0) {
    throw new RangeError('gzBytes must be a non-negative finite number.');
  }
  if (!Number.isFinite(rawBytes) || rawBytes < 0) {
    throw new RangeError('rawBytes must be a non-negative finite number.');
  }
  if (!Number.isFinite(warningMiB) || warningMiB <= 0) {
    throw new RangeError('warningMiB must be a positive finite number.');
  }
  if (!Number.isFinite(criticalMiB) || criticalMiB <= 0 || warningMiB >= criticalMiB) {
    throw new RangeError('criticalMiB must be a finite number greater than warningMiB.');
  }

  const rawMiB = Number((rawBytes / BYTES_PER_MIB).toFixed(3));
  const gzMiB = Number((gzBytes / BYTES_PER_MIB).toFixed(3));
  const warningBytes = warningMiB * BYTES_PER_MIB;
  const criticalBytes = criticalMiB * BYTES_PER_MIB;

  let status: WorkerBundleBudgetStatus = 'ok';
  let message = `CF Worker bundle ${artifactPath} within budget (${gzMiB.toFixed(2)} MiB gzipped < ${warningMiB.toFixed(1)} MiB warning threshold)`;

  if (gzBytes >= criticalBytes) {
    status = 'critical';
    message = `CF Worker bundle ${artifactPath} exceeds ${criticalMiB.toFixed(1)} MiB gzip critical limit (${gzMiB.toFixed(2)} MiB compressed)`;
  } else if (gzBytes >= warningBytes) {
    status = 'warning';
    message = `CF Worker bundle ${artifactPath} approaching ${criticalMiB.toFixed(1)} MiB gzip limit (${gzMiB.toFixed(2)} MiB >= ${warningMiB.toFixed(1)} MiB warning threshold)`;
  }

  return {
    artifactPath,
    exists: true,
    rawBytes,
    gzBytes,
    rawMiB,
    gzMiB,
    warningMiB,
    criticalMiB,
    status,
    message,
  };
}

export function analyzeWorkerArtifact(
  workerFilePath: string,
  rootDir: string,
  options: { warningMiB?: number; criticalMiB?: number } = {},
): WorkerBundleBudgetReport {
  const warningMiB = options.warningMiB ?? WORKER_GZIP_WARNING_MIB;
  const criticalMiB = options.criticalMiB ?? WORKER_GZIP_CRITICAL_MIB;
  const artifactPath = relative(rootDir, workerFilePath);

  if (!existsSync(workerFilePath)) {
    return {
      artifactPath,
      exists: false,
      rawBytes: 0,
      gzBytes: 0,
      rawMiB: 0,
      gzMiB: 0,
      warningMiB,
      criticalMiB,
      status: 'missing',
      message: `CF Worker artifact ${artifactPath} not found (run OpenNext build first)`,
    };
  }

  const rawBytes = statSync(workerFilePath).size;
  const gzBytes = gzipSize(readFileSync(workerFilePath));
  return evaluateWorkerGzipBudget(gzBytes, rawBytes, artifactPath, { warningMiB, criticalMiB });
}

function analyzeFile(filePath: string, rootDir: string): ChunkInfo {
  const raw = statSync(filePath).size;
  const gz = gzipSize(readFileSync(filePath));
  return {
    filePath,
    relativePath: relative(rootDir, filePath),
    rawSize: raw,
    gzSize: gz,
  };
}

function analyzeRoutes(nextDir: string, thresholdBytes: number): RouteReport[] {
  const chunksDir = join(nextDir, 'server', 'chunks');
  if (!existsSync(chunksDir)) {
    process.stderr.write('[perf/bundle-analyzer] .next/server/chunks not found — skipping route analysis\n');
    return [];
  }

  const actionFiles = readdirSync(chunksDir).filter(
    (f) => f.endsWith('.js') && f.includes('_route_actions_'),
  );

  const routeMap = new Map<string, string[]>();
  for (const f of actionFiles) {
    const match = f.match(/_next-internal_server_app_(.+?)_route_actions_/);
    if (!match) continue;
    const rawRoute = match[1]
      .replace(/_/g, '/')
      .replace(/\[([^\]]+)\]/g, ':$1');
    const route = rawRoute.startsWith('api/') ? `/${rawRoute}` : `/api/${rawRoute}`;
    const existing = routeMap.get(route) ?? [];
    existing.push(join(chunksDir, f));
    routeMap.set(route, existing);
  }

  const reports: RouteReport[] = [];
  for (const [route, files] of routeMap) {
    const chunks = files.map((f) => analyzeFile(f, PROJECT_ROOT));
    const totalRaw = chunks.reduce((sum, c) => sum + c.rawSize, 0);
    const totalGz = chunks.reduce((sum, c) => sum + c.gzSize, 0);

    reports.push({
      route,
      actionFiles: chunks,
      totalRawSize: totalRaw,
      totalGzSize: totalGz,
      exceedsThreshold: totalGz > thresholdBytes,
    });
  }

  return reports.sort((a, b) => b.totalGzSize - a.totalGzSize);
}

function analyzeChunks(dir: string, pattern: RegExp): ChunkInfo[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => pattern.test(f))
    .map((f) => analyzeFile(join(dir, f), PROJECT_ROOT))
    .sort((a, b) => b.gzSize - a.gzSize);
}

export function findOversized(chunks: readonly ChunkInfo[], thresholdBytes: number): ChunkInfo[] {
  return chunks.filter((c) => c.gzSize > thresholdBytes);
}

function writeLine(line = ''): void {
  process.stdout.write(`${line}\n`);
}

function printHumanReport(
  report: BundleReport,
  totalClientGz: number,
  totalServerGz: number,
  thresholdBytes: number,
): void {
  writeLine('');
  writeLine('='.repeat(60));
  writeLine('  Bundle Size Analysis — Sophia AI Factory');
  writeLine('='.repeat(60));
  writeLine('');

  if (report.routes.length > 0) {
    writeLine('Route Action Files (Turbopack wrappers):');
    writeLine('-'.repeat(60));
    for (const r of report.routes.slice(0, 20)) {
      const status = r.exceedsThreshold ? ' EXCEEDS' : '';
      writeLine(`  ${r.route.padEnd(55)} ${formatSize(r.totalGzSize).padStart(10)}${status}`);
    }
    if (report.routes.length > 20) {
      writeLine(`  ... and ${report.routes.length - 20} more routes`);
    }
    writeLine('');
  }

  writeLine('Client-Side Chunks:');
  writeLine('-'.repeat(60));
  writeLine(`  Total: ${report.totalClientChunks} chunks, ${formatSize(totalClientGz)} gzipped`);
  for (const c of report.clientChunks.slice(0, 10)) {
    const oversized = c.gzSize > thresholdBytes ? ` EXCEEDS ${report.thresholdKB}KB` : '';
    writeLine(`    ${basename(c.relativePath).padEnd(45)} ${formatSize(c.gzSize).padStart(10)}${oversized}`);
  }
  writeLine('');

  writeLine('Server Chunks (shared modules):');
  writeLine('-'.repeat(60));
  writeLine(`  Total: ${report.totalServerChunks} chunks, ${formatSize(totalServerGz)} gzipped`);
  for (const c of report.serverChunks.slice(0, 10)) {
    const oversized = c.gzSize > thresholdBytes ? ` EXCEEDS ${report.thresholdKB}KB` : '';
    writeLine(`    ${basename(c.relativePath).padEnd(45)} ${formatSize(c.gzSize).padStart(10)}${oversized}`);
  }
  writeLine('');

  writeLine('CF Worker Bundle Budget (.open-next/worker.js):');
  writeLine('-'.repeat(60));
  if (report.cfWorkerEntryBudget.exists) {
    writeLine(
      `  worker.js: ${formatSize(report.cfWorkerEntryBudget.rawBytes)} raw, ` +
      `${formatSize(report.cfWorkerEntryBudget.gzBytes)} gzipped [${report.cfWorkerEntryBudget.status.toUpperCase()}]`,
    );
  } else {
    writeLine(`  ${report.cfWorkerEntryBudget.message}`);
  }
  if (report.cfWorkerBundle) {
    writeLine(`  handler.mjs: ${report.cfWorkerBundle.rawMB.toFixed(2)} MiB raw, ${report.cfWorkerBundle.gzMB.toFixed(2)} MiB gzipped`);
  }
  writeLine('');

  writeLine('='.repeat(60));
  writeLine('  Summary');
  writeLine('='.repeat(60));
  writeLine(`  Routes analyzed: ${report.routes.length}`);
  writeLine(`  Client chunks: ${report.totalClientChunks} (${formatSize(totalClientGz)} gz)`);
  writeLine(`  Server chunks: ${report.totalServerChunks} (${formatSize(totalServerGz)} gz)`);
  if (report.violations.length > 0) {
    writeLine('');
    writeLine('  VIOLATIONS:');
    for (const v of report.violations) {
      writeLine(`    ${v.route} — ${formatSize(v.totalGzSize)} gzipped (limit: ${report.thresholdKB}KB)`);
    }
  }
  if (report.warnings.length > 0) {
    writeLine('');
    writeLine('  WARNINGS:');
    for (const w of report.warnings) {
      writeLine(`    - ${w}`);
    }
  }
  writeLine('');
}

function main(): void {
  const { jsonOutput, thresholdKB, requireWorker } = parseBundleAnalyzerArgs(process.argv.slice(2));
  const thresholdBytes = thresholdKB * 1024;
  const warnings: string[] = [];

  const nextDir = join(PROJECT_ROOT, '.next');
  const routeReports = analyzeRoutes(nextDir, thresholdBytes);
  const routeViolations = routeReports.filter((r) => r.exceedsThreshold);

  const clientChunks = analyzeChunks(join(nextDir, 'static', 'chunks'), /\.js$/);
  const totalClientGz = clientChunks.reduce((sum, c) => sum + c.gzSize, 0);
  const clientOversized = findOversized(clientChunks, thresholdBytes);
  if (clientOversized.length > 0) {
    warnings.push(`${clientOversized.length} client chunk(s) exceed ${thresholdKB}KB gzipped`);
  }

  const serverChunks = analyzeChunks(join(nextDir, 'server', 'chunks'), /\.js$/);
  const totalServerGz = serverChunks.reduce((sum, c) => sum + c.gzSize, 0);
  const serverOversized = findOversized(serverChunks, thresholdBytes);
  if (serverOversized.length > 0) {
    warnings.push(`${serverOversized.length} server chunk(s) exceed ${thresholdKB}KB gzipped`);
  }

  const workerEntryPath = join(PROJECT_ROOT, '.open-next', 'worker.js');
  const cfWorkerEntryBudget = analyzeWorkerArtifact(workerEntryPath, PROJECT_ROOT);
  if (
    cfWorkerEntryBudget.status === 'critical' ||
    cfWorkerEntryBudget.status === 'warning' ||
    (requireWorker && cfWorkerEntryBudget.status === 'missing')
  ) {
    warnings.push(cfWorkerEntryBudget.message);
  }

  const handlerPath = join(PROJECT_ROOT, '.open-next', 'server-functions', 'default', 'handler.mjs');
  const handlerBudget = analyzeWorkerArtifact(handlerPath, PROJECT_ROOT);
  const cfWorkerBundle = handlerBudget.exists
    ? { exists: true, rawMB: handlerBudget.rawMiB, gzMB: handlerBudget.gzMiB }
    : null;
  if (handlerBudget.status === 'critical' || handlerBudget.status === 'warning') {
    warnings.push(handlerBudget.message);
  }

  const report: BundleReport = {
    timestamp: new Date().toISOString(),
    thresholdKB,
    routes: routeReports,
    clientChunks: clientChunks.slice(0, 20),
    serverChunks: serverChunks.slice(0, 20),
    totalClientChunks: clientChunks.length,
    totalServerChunks: serverChunks.length,
    totalClientGzKB: Math.round(totalClientGz / 1024),
    totalServerGzKB: Math.round(totalServerGz / 1024),
    cfWorkerBundle,
    cfWorkerEntryBudget,
    violations: routeViolations,
    oversizedServerChunks: serverOversized,
    warnings,
  };

  if (!jsonOutput) {
    printHumanReport(report, totalClientGz, totalServerGz, thresholdBytes);
  }

  const reportDir = join(PROJECT_ROOT, '.orchestrate', 'latest');
  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }
  const reportPath = join(reportDir, 'bundle-analysis.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  if (!jsonOutput) {
    writeLine(`Report written to: ${reportPath}`);
  } else {
    writeLine(JSON.stringify(report, null, 2));
  }

  const failed = shouldFailBundleGate(report, {
    requireWorker,
    handlerStatus: handlerBudget.status,
  });
  process.exit(failed ? 1 : 0);
}

const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
