#!/usr/bin/env node
/**
 * SLO Performance Check — CI Gate
 * Validates SLO targets against last 30 days of data from D1.
 * Supports legacy defaults and Phase 4 scale SLO profile (p95 < 200ms).
 * Exits with code 1 if any SLO target is violated.
 *
 * Usage:
 *   npm run perf:check
 *   npx tsx scripts/perf-check.ts --profile=phase4-scale [--json]
 */

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const RETIRED_DOMAIN_SUFFIX = ['agencyos', 'network'].join('.');
const BLOCKED_PERF_HOSTS = new Set([
  'sophia-ai-factory.minhlong-rice.workers.dev',
  'www.sophia-ai-factory.minhlong-rice.workers.dev',
  'sophia-ai-factory.agencyos-openclaw.workers.dev',
  'www.sophia-ai-factory.agencyos-openclaw.workers.dev',
  `sophia.${RETIRED_DOMAIN_SUFFIX}`,
  `www.sophia.${RETIRED_DOMAIN_SUFFIX}`,
]);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export type SLOOperator = 'gte' | 'lte' | 'lt' | 'gt';
export type SLOProfile = 'legacy' | 'phase4-scale';

export interface SLOConfig {
  name: string;
  targetValue: number;
  targetOperator: SLOOperator;
  routes: string[];
  thresholdMs?: number;
  description: string;
  descriptionVi: string;
}

export interface SLOResult {
  name: string;
  targetValue: number;
  measuredValue: number;
  passed: boolean;
  details: string;
}

export interface D1BurnRow {
  measured_value?: number | null;
  burn_rate?: number | null;
  metadata?: string | null;
}

export const PHASE4_P95_TARGET_MS = 200;

export const LEGACY_SLO_CONFIGS: readonly SLOConfig[] = [
  {
    name: 'availability',
    targetValue: 0.995, // 99.5%
    targetOperator: 'gte',
    routes: ['/api/', '/dashboard/', '/webhook/'],
    description: 'Availability >= 99.5%',
    descriptionVi: 'Tính khả dụng >= 99.5%',
  },
  {
    name: 'error_rate',
    targetValue: 0.01, // 1%
    targetOperator: 'lte',
    routes: ['/api/', '/webhook/'],
    description: 'Error Rate <= 1%',
    descriptionVi: 'Tỷ lệ lỗi <= 1%',
  },
  {
    name: 'api_latency_p95',
    targetValue: 800, // 800ms
    targetOperator: 'lte',
    routes: ['/api/'],
    thresholdMs: 800,
    description: 'API Latency p95 <= 800ms',
    descriptionVi: 'Độ trễ API p95 <= 800ms',
  },
  {
    name: 'health_latency_p95',
    targetValue: 500, // 500ms
    targetOperator: 'lte',
    routes: ['/api/health', '/api/version'],
    thresholdMs: 500,
    description: 'Health Latency p95 <= 500ms',
    descriptionVi: 'Độ trễ Health p95 <= 500ms',
  },
  {
    name: 'webhook_delivery_p95',
    targetValue: 300000, // 5 minutes = 300000ms
    targetOperator: 'lte',
    routes: ['/webhook/'],
    thresholdMs: 300000,
    description: 'Webhook Delivery p95 <= 5 min',
    descriptionVi: 'Giao webhook p95 <= 5 phút',
  },
];

export const PHASE4_SCALE_SLO_CONFIGS: readonly SLOConfig[] = [
  LEGACY_SLO_CONFIGS[0],
  LEGACY_SLO_CONFIGS[1],
  {
    name: 'api_latency_p95',
    targetValue: PHASE4_P95_TARGET_MS,
    targetOperator: 'lt',
    routes: ['/api/'],
    thresholdMs: PHASE4_P95_TARGET_MS,
    description: 'Phase 4 API Latency p95 < 200ms',
    descriptionVi: 'Độ trễ API Phase 4 p95 < 200ms',
  },
  {
    name: 'health_latency_p95',
    targetValue: PHASE4_P95_TARGET_MS,
    targetOperator: 'lt',
    routes: ['/api/health', '/api/version'],
    thresholdMs: PHASE4_P95_TARGET_MS,
    description: 'Phase 4 Health Latency p95 < 200ms',
    descriptionVi: 'Độ trễ Health Phase 4 p95 < 200ms',
  },
  LEGACY_SLO_CONFIGS[4],
];

export function getSloConfigs(profile: SLOProfile = 'legacy'): readonly SLOConfig[] {
  return profile === 'phase4-scale' ? PHASE4_SCALE_SLO_CONFIGS : LEGACY_SLO_CONFIGS;
}

export interface PerfCheckArgs {
  profile: SLOProfile;
  jsonOutput: boolean;
  strict: boolean;
}

export function parsePerfCheckArgs(
  argv: readonly string[],
  env: Record<string, string | undefined> = process.env,
): PerfCheckArgs {
  let profileArg: string | undefined;
  let jsonOutput = false;
  let strict = false;

  for (const arg of argv) {
    if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--strict') {
      strict = true;
    } else if (arg.startsWith('--profile=')) {
      if (profileArg !== undefined) {
        throw new Error('Duplicate --profile flag is not allowed.');
      }
      profileArg = arg.slice('--profile='.length).trim();
    } else if (arg.startsWith('-')) {
      throw new Error(`Unsupported flag: ${arg}`);
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }

  const rawProfile = profileArg ?? (env.PERF_SLO_PROFILE ?? 'legacy').trim();
  let profile: SLOProfile;
  if (rawProfile === '' || rawProfile === 'legacy') {
    profile = 'legacy';
  } else if (rawProfile === 'phase4-scale') {
    profile = 'phase4-scale';
  } else {
    throw new Error(`Unsupported SLO profile "${rawProfile}". Expected "legacy" or "phase4-scale".`);
  }

  return { profile, jsonOutput, strict };
}

export function resolveSloProfile(
  argv: readonly string[],
  env: Record<string, string | undefined> = process.env,
): SLOProfile {
  return parsePerfCheckArgs(argv, env).profile;
}

export function resolvePerfTargetUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || rawUrl.trim() === '') {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (/[\s\\@]/.test(trimmed)) {
    throw new Error('PERF_TARGET_URL must not contain whitespace, backslashes, or embedded credentials.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('PERF_TARGET_URL must be a valid absolute URL.');
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('PERF_TARGET_URL must not contain embedded credentials.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.+$/, '');
  if (BLOCKED_PERF_HOSTS.has(hostname)) {
    throw new Error('PERF_TARGET_URL blocks production and retired domains; use a local or approved staging origin.');
  }

  const isLocal = LOCAL_HOSTS.has(hostname);
  if (parsed.protocol === 'http:' && !isLocal) {
    throw new Error('Remote PERF_TARGET_URL targets must use HTTPS.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('PERF_TARGET_URL must use HTTP (localhost) or HTTPS.');
  }

  return parsed.origin;
}

export function calculateDeterministicPercentile(
  samples: readonly number[],
  percentile: number,
): number {
  if (samples.length === 0) return 0;
  const finiteSamples = samples
    .filter((sample) => typeof sample === 'number' && Number.isFinite(sample) && sample >= 0)
    .sort((a, b) => a - b);

  if (finiteSamples.length === 0) return 0;

  const clampedPercentile = Number.isFinite(percentile)
    ? Math.min(1, Math.max(0, percentile))
    : 0;
  const rankIndex = Math.min(
    finiteSamples.length - 1,
    Math.max(0, Math.ceil(finiteSamples.length * clampedPercentile) - 1),
  );
  return finiteSamples[rankIndex];
}

export function evaluateSloMeasurement(
  slo: SLOConfig,
  measuredValue: number | null | undefined,
  details: string,
  options: { strictNoBaseline?: boolean } = {},
): SLOResult {
  if (measuredValue === null || measuredValue === undefined || !Number.isFinite(measuredValue)) {
    return {
      name: slo.name,
      targetValue: slo.targetValue,
      measuredValue: 0,
      passed: !options.strictNoBaseline,
      details,
    };
  }

  let passed = false;
  switch (slo.targetOperator) {
    case 'gte':
      passed = measuredValue >= slo.targetValue;
      break;
    case 'lte':
      passed = measuredValue <= slo.targetValue;
      break;
    case 'lt':
      passed = measuredValue < slo.targetValue;
      break;
    case 'gt':
      passed = measuredValue > slo.targetValue;
      break;
  }

  return {
    name: slo.name,
    targetValue: slo.targetValue,
    measuredValue,
    passed,
    details,
  };
}

export function evaluateLatencySamplesSlo(
  slo: SLOConfig,
  samplesMs: readonly number[],
  percentile = 0.95,
): SLOResult {
  const validSamples = samplesMs.filter(
    (sample) => typeof sample === 'number' && Number.isFinite(sample) && sample >= 0,
  );
  if (validSamples.length === 0) {
    return evaluateSloMeasurement(
      slo,
      null,
      'No valid latency samples provided for percentile evaluation',
      { strictNoBaseline: true },
    );
  }

  const computed = calculateDeterministicPercentile(validSamples, percentile);
  return evaluateSloMeasurement(
    slo,
    computed,
    `Computed p${Math.round(percentile * 100)} from ${validSamples.length} sample(s)`,
  );
}

export function matchesRoute(pathname: string, routePatterns: readonly string[]): boolean {
  return routePatterns.some((pattern) => pathname.startsWith(pattern));
}

export type D1QueryResult =
  | { ok: true; rows: D1BurnRow[] }
  | { ok: false; error: string };

export function interpolateD1Sql(sql: string, params: readonly (string | number)[] = []): string {
  return sql.replace(/\?(\d+)/g, (_match, rawIndex: string) => {
    const paramIndex = Number.parseInt(rawIndex, 10) - 1;
    if (paramIndex < 0 || paramIndex >= params.length) {
      throw new RangeError(`Missing SQL parameter for placeholder ?${rawIndex}.`);
    }
    const value = params[paramIndex];
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new RangeError(`SQL numeric parameter ?${rawIndex} must be finite.`);
      }
      return String(value);
    }
    return `'${value.replace(/'/g, "''")}'`;
  });
}

function queryD1(sql: string, params: readonly (string | number)[] = []): D1QueryResult {
  const fullSql = interpolateD1Sql(sql, params);

  const result = spawnSync('npx', [
    'wrangler', 'd1', 'execute', 'sophia-raas-db',
    '--command', fullSql,
    '--remote',
    '--json',
  ], {
    cwd: PROJECT_ROOT,
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) {
    const error = `Wrangler D1 query failed: ${result.error.message}`;
    process.stderr.write(`[perf:check] ${error}\n`);
    return { ok: false, error };
  }

  if (result.status !== 0) {
    const error = `Wrangler D1 query exited with code ${result.status}`;
    process.stderr.write(`[perf:check] ${error}: ${result.stderr}\n`);
    return { ok: false, error };
  }

  try {
    const output: unknown = JSON.parse(result.stdout);
    if (Array.isArray(output) && output.length > 0) {
      const firstEntry = output[0] as { results?: unknown };
      if (Array.isArray(firstEntry?.results)) {
        return { ok: true, rows: firstEntry.results as D1BurnRow[] };
      }
    }
    return { ok: true, rows: [] };
  } catch {
    const error = 'Failed to parse wrangler D1 JSON output';
    process.stderr.write(`[perf:check] ${error}\n`);
    return { ok: false, error };
  }
}

async function checkSLO(
  slo: SLOConfig,
  options: { strictNoBaseline: boolean; failOnQueryError: boolean },
): Promise<SLOResult> {
  const yearMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

  const burnQuery = `
    SELECT * FROM slo_burn
    WHERE slo_name = ?1
    AND year_month = ?2
  `;

  const queryResult = queryD1(burnQuery, [slo.name, yearMonth]);
  if (!queryResult.ok) {
    return evaluateSloMeasurement(
      slo,
      null,
      `D1 query error: ${queryResult.error}`,
      { strictNoBaseline: options.failOnQueryError },
    );
  }

  const burnRow = queryResult.rows[0];
  if (burnRow && typeof burnRow.measured_value === 'number' && Number.isFinite(burnRow.measured_value)) {
    return evaluateSloMeasurement(
      slo,
      burnRow.measured_value,
      `Monthly aggregate from slo_burn table (${yearMonth})`,
    );
  }

  return evaluateSloMeasurement(
    slo,
    null,
    'No metrics data available in slo_burn table — run monthly cron first (WARNING: no baseline)',
    { strictNoBaseline: options.strictNoBaseline },
  );
}

function formatTargetValue(slo: SLOConfig): string {
  if (slo.targetValue < 1) {
    return `${(slo.targetValue * 100).toFixed(1)}%`;
  }
  if (slo.thresholdMs !== undefined) {
    return `${slo.thresholdMs}ms`;
  }
  return String(slo.targetValue);
}

function formatMeasuredValue(measuredValue: number, slo: SLOConfig): string {
  if (slo.targetValue < 1) {
    return `${(measuredValue * 100).toFixed(2)}%`;
  }
  if (measuredValue > 1000) {
    return `${(measuredValue / 1000).toFixed(1)}s`;
  }
  return `${measuredValue.toFixed(0)}ms`;
}

async function main(): Promise<void> {
  const { profile, jsonOutput, strict } = parsePerfCheckArgs(process.argv.slice(2), process.env);
  const targetOrigin = resolvePerfTargetUrl(process.env.PERF_TARGET_URL);
  const sloConfigs = getSloConfigs(profile);
  const failOnQueryError = strict || profile === 'phase4-scale' || process.env.CI === 'true';

  if (!jsonOutput) {
    process.stdout.write(`SLO Performance Check — Sophia AI Factory (profile: ${profile})\n`);
    if (targetOrigin) {
      process.stdout.write(`Target Origin: ${targetOrigin}\n`);
    }
    process.stdout.write('============================================\n\n');
  }

  const results: SLOResult[] = [];
  let allPassed = true;

  for (const slo of sloConfigs) {
    const result = await checkSLO(slo, {
      strictNoBaseline: strict,
      failOnQueryError,
    });
    results.push(result);

    if (!jsonOutput) {
      const status = result.passed ? 'PASS' : 'FAIL';
      process.stdout.write(`[${status}] ${slo.description} / ${slo.descriptionVi}\n`);
      process.stdout.write(
        `       Target: ${formatTargetValue(slo)}  |  Measured: ${formatMeasuredValue(result.measuredValue, slo)}\n`,
      );
      process.stdout.write(`       ${result.details}\n\n`);
    }

    if (!result.passed) {
      allPassed = false;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;

  if (jsonOutput) {
    process.stdout.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        profile,
        targetOrigin,
        passed: allPassed,
        passedCount,
        totalCount: results.length,
        results,
      }, null, 2)}\n`,
    );
  } else {
    process.stdout.write('============================================\n');
    process.stdout.write(`Summary: ${passedCount}/${results.length} SLOs passed\n`);
    if (!allPassed) {
      process.stdout.write('\nSLO CHECK FAILED — One or more SLO targets violated\n');
      process.stdout.write('Check runbooks: docs/runbooks/phase4-scale-load-and-bundle-budget.md\n');
    } else {
      process.stdout.write('\nAll SLO targets met\n');
    }
  }

  process.exit(allPassed ? 0 : 1);
}

const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Fatal error: ${message}\n`);
    process.exit(1);
  });
}