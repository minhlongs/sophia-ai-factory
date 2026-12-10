import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PHASE4_DEFAULT_TARGET_P95_MS,
  PHASE4_MAX_CONCURRENCY,
  calculatePercentile,
  evaluateLoadTestGate,
  parseLoadTestArgs,
  validateLoadTestTarget,
} from '../load-test-target.mjs';
import { runLoadTest } from '../load-test.mjs';
import {
  LEGACY_SLO_CONFIGS,
  PHASE4_P95_TARGET_MS,
  PHASE4_SCALE_SLO_CONFIGS,
  calculateDeterministicPercentile,
  evaluateLatencySamplesSlo,
  evaluateSloMeasurement,
  getSloConfigs,
  interpolateD1Sql,
  matchesRoute,
  parsePerfCheckArgs,
  resolvePerfTargetUrl,
  resolveSloProfile,
} from '../perf-check';
import {
  BYTES_PER_MIB,
  WORKER_GZIP_CRITICAL_MIB,
  WORKER_GZIP_WARNING_MIB,
  analyzeWorkerArtifact,
  evaluateWorkerGzipBudget,
  formatSize,
  parseBundleAnalyzerArgs,
  shouldFailBundleGate,
} from '../perf/bundle-analyzer';

const RETIRED_HOST = ['sophia', 'agencyos', 'network'].join('.');
const RETIRED_WWW_HOST = ['www', 'sophia', 'agencyos', 'network'].join('.');

describe('Phase 4 Load Test Target & Production Safety Lock', () => {
  it.each([
    'https://sophia-ai-factory.minhlong-rice.workers.dev',
    'https://www.sophia-ai-factory.minhlong-rice.workers.dev',
    'https://SOPHIA-AI-FACTORY.MINHLONG-RICE.WORKERS.DEV',
    'https://sophia-ai-factory.minhlong-rice.workers.dev.',
    'https://sophia-ai-factory.minhlong-rice.workers.dev..',
    'https://sophia-ai-factory.minhlong-rice.workers.dev:443',
    'https://sophia-ai-factory.agencyos-openclaw.workers.dev',
    'https://www.sophia-ai-factory.agencyos-openclaw.workers.dev',
    `https://${RETIRED_HOST}`,
    `https://${RETIRED_WWW_HOST}`,
    'https://sophia-ai-factory%2eminhlong-rice.workers.dev',
    'https://%73ophia-ai-factory.minhlong-rice.workers.dev',
    'https://sophia-ai-factory.minhlong-rice.workers.dev\\api\\health',
    'https://sophia-ai-factory。minhlong-rice.workers.dev',
  ])('blocks production, retired, and adversarial URL normalization bypass %s', (target) => {
    expect(() => validateLoadTestTarget(target, 'run-staging-load')).toThrow();
  });

  it('allows local HTTP and HTTPS origins without remote staging confirmation', () => {
    expect(validateLoadTestTarget('http://localhost:3000', undefined)).toBe('http://localhost:3000');
    expect(validateLoadTestTarget('https://localhost:3000', undefined)).toBe('https://localhost:3000');
    expect(validateLoadTestTarget('http://127.0.0.1:3000', undefined)).toBe('http://127.0.0.1:3000');
    expect(validateLoadTestTarget('http://[::1]:3000', undefined)).toBe('http://[::1]:3000');
  });

  it('requires explicit confirmation for remote HTTPS staging targets', () => {
    expect(() => validateLoadTestTarget('https://staging-sophia.example.com', undefined)).toThrow(
      'SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load',
    );
    expect(validateLoadTestTarget('https://staging-sophia.example.com', 'run-staging-load')).toBe(
      'https://staging-sophia.example.com',
    );
  });

  it.each([
    'http://staging-sophia.example.com',
    'https://staging-sophia.example.com/api/health',
    'https://staging-sophia.example.com?probe=1',
    'https://staging-sophia.example.com?',
    'https://staging-sophia.example.com#frag',
    'https://operator@staging-sophia.example.com',
    'https://staging-sophia.example.com:99999',
  ])('rejects unsafe or malformed target %s', (target) => {
    expect(() => validateLoadTestTarget(target, 'run-staging-load')).toThrow();
  });
});

describe('Phase 4 Concurrency Bounds (1..100) & CLI Flag Parsing', () => {
  it('supports Phase 4 concurrency from 1 up to 100', () => {
    expect(PHASE4_MAX_CONCURRENCY).toBe(100);
    expect(parseLoadTestArgs(['http://localhost:3000', '1', '10'], {})).toEqual({
      url: 'http://localhost:3000',
      concurrency: 1,
      requestsPerWorker: 10,
      targetP95Ms: null,
      jsonOutput: false,
    });

    expect(
      parseLoadTestArgs(
        ['http://localhost:3000', '100', '20', '--target-p95-ms=200', '--json'],
        {},
      ),
    ).toEqual({
      url: 'http://localhost:3000',
      concurrency: 100,
      requestsPerWorker: 20,
      targetP95Ms: 200,
      jsonOutput: true,
    });
  });

  it('applies default 200ms target when --phase4 is passed without explicit --target-p95-ms', () => {
    const parsed = parseLoadTestArgs(['http://localhost:3000', '100', '5', '--phase4'], {});
    expect(parsed.targetP95Ms).toBe(PHASE4_DEFAULT_TARGET_P95_MS);
    expect(parsed.concurrency).toBe(100);
  });

  it.each(['0', '-5', '101', '50.5', '1e2', '0x64', '+10', '', 'abc'])(
    'rejects invalid or out-of-bounds concurrency value "%s"',
    (concurrency) => {
      expect(() => parseLoadTestArgs(['http://localhost:3000', concurrency, '10'], {})).toThrow();
    },
  );

  it.each([
    '--target-p95-ms=0',
    '--target-p95-ms=-10',
    '--target-p95-ms=1e2',
    '--target-p95-ms=60001',
    '--target-p95-ms=abc',
    '--unknown-flag',
    '-h',
  ])('rejects invalid CLI flag %s', (flag) => {
    expect(() => parseLoadTestArgs(['http://localhost:3000', '10', '10', flag], {})).toThrow();
  });

  it('rejects duplicate --target-p95-ms flags', () => {
    expect(() =>
      parseLoadTestArgs(
        ['http://localhost:3000', '10', '10', '--target-p95-ms=200', '--target-p95-ms=500'],
        {},
      ),
    ).toThrow('Duplicate --target-p95-ms');
  });
});

describe('runLoadTest Runtime Guardrails (No Redirect Following, Body Drain, Error Latency)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes redirect: manual, drains response bodies, and counts 3xx redirects as errors', async () => {
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      body: { cancel: cancelSpy },
    } as unknown as Response).mockResolvedValueOnce({
      ok: false,
      status: 307,
      body: { cancel: cancelSpy },
    } as unknown as Response);

    const summary = await runLoadTest({
      url: 'http://localhost:3000',
      concurrency: 1,
      requestsPerWorker: 2,
      targetP95Ms: 200,
      jsonOutput: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[0][1]?.redirect).toBe('manual');
    expect(cancelSpy).toHaveBeenCalledTimes(2);
    expect(summary.completed).toBe(2);
    expect(summary.errors).toBe(1);
    expect(summary.passed).toBe(false);
  });

  it('records duration on network/timeout errors instead of silently omitting them', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));

    const summary = await runLoadTest({
      url: 'http://localhost:3000',
      concurrency: 1,
      requestsPerWorker: 1,
      targetP95Ms: 200,
      jsonOutput: true,
    });

    expect(summary.completed).toBe(1);
    expect(summary.errors).toBe(1);
    expect(summary.passed).toBe(false);
    expect(summary.latencyMs.max).toBeGreaterThanOrEqual(0);
  });
});

describe('Phase 4 p95 < 200ms Evaluation & Deterministic Percentiles', () => {
  it('computes deterministic percentiles without mutating caller arrays or returning NaN', () => {
    const unsorted = [180, 40, 120, 90, 210];
    const snapshot = [...unsorted];
    expect(calculatePercentile([], 0.95)).toBe(0);
    expect(calculatePercentile([Number.NaN, -5, Number.POSITIVE_INFINITY], 0.95)).toBe(0);
    expect(calculatePercentile(unsorted, 0.5)).toBe(120);
    expect(calculatePercentile(unsorted, 0.95)).toBe(210);
    expect(unsorted).toEqual(snapshot);

    const gateEmpty = evaluateLoadTestGate({
      durationsMs: [],
      completed: 0,
      errors: 0,
      totalTimeMs: 0,
      targetP95Ms: 200,
    });
    expect(gateEmpty.passed).toBe(false);
    expect(gateEmpty.p95Passed).toBe(false);
    expect(gateEmpty.requestsPerSecond).toBe(0);
    expect(gateEmpty.errorRate).toBe(0);
    expect(Number.isNaN(gateEmpty.requestsPerSecond)).toBe(false);
  });

  it('passes load gate when errors === 0 and p95 < 200ms, fails at >= 200ms', () => {
    const fastSamples = Array.from({ length: 100 }, (_, index) => index + 50); // 50..149ms, p95=144
    const passResult = evaluateLoadTestGate({
      durationsMs: fastSamples,
      completed: 100,
      errors: 0,
      totalTimeMs: 1000,
      targetP95Ms: 200,
    });
    expect(passResult.passed).toBe(true);
    expect(passResult.p95Passed).toBe(true);
    expect(passResult.latencyMs.p95).toBeLessThan(200);

    const boundarySamples = Array.from({ length: 100 }, () => 200);
    const boundaryResult = evaluateLoadTestGate({
      durationsMs: boundarySamples,
      completed: 100,
      errors: 0,
      totalTimeMs: 1000,
      targetP95Ms: 200,
    });
    expect(boundaryResult.p95Passed).toBe(false);
    expect(boundaryResult.passed).toBe(false);

    const errorResult = evaluateLoadTestGate({
      durationsMs: fastSamples,
      completed: 100,
      errors: 1,
      totalTimeMs: 1000,
      targetP95Ms: 200,
    });
    expect(errorResult.p95Passed).toBe(true);
    expect(errorResult.passed).toBe(false);
  });

  it('aligns perf-check Phase 4 scale profile to p95 < 200ms while preserving legacy defaults', () => {
    expect(PHASE4_P95_TARGET_MS).toBe(200);
    const legacyApi = LEGACY_SLO_CONFIGS.find((slo) => slo.name === 'api_latency_p95');
    const phase4Api = PHASE4_SCALE_SLO_CONFIGS.find((slo) => slo.name === 'api_latency_p95');
    const phase4Health = PHASE4_SCALE_SLO_CONFIGS.find((slo) => slo.name === 'health_latency_p95');

    expect(legacyApi?.targetValue).toBe(800);
    expect(phase4Api?.targetValue).toBe(200);
    expect(phase4Api?.targetOperator).toBe('lt');
    expect(phase4Health?.targetValue).toBe(200);
    expect(phase4Health?.targetOperator).toBe('lt');

    expect(resolveSloProfile([], {})).toBe('legacy');
    expect(resolveSloProfile(['--profile=phase4-scale'], {})).toBe('phase4-scale');
    expect(resolveSloProfile([], { PERF_SLO_PROFILE: 'phase4-scale' })).toBe('phase4-scale');
    expect(parsePerfCheckArgs(['--profile=phase4-scale', '--strict', '--json'], {})).toEqual({
      profile: 'phase4-scale',
      strict: true,
      jsonOutput: true,
    });
    expect(() => resolveSloProfile(['--profile=invalid'], {})).toThrow('Unsupported SLO profile');
    expect(() => parsePerfCheckArgs(['--unknown'], {})).toThrow('Unsupported flag');
    expect(() =>
      parsePerfCheckArgs(['--profile=legacy', '--profile=phase4-scale'], {}),
    ).toThrow('Duplicate --profile');

    expect(getSloConfigs('phase4-scale')).toBe(PHASE4_SCALE_SLO_CONFIGS);
    expect(getSloConfigs('legacy')).toBe(LEGACY_SLO_CONFIGS);
    expect(matchesRoute('/api/health', ['/api/health', '/api/version'])).toBe(true);
    expect(matchesRoute('/dashboard', ['/api/'])).toBe(false);
  });

  it('evaluates perf-check latency samples, target URLs, and D1 SQL interpolation safely', () => {
    const phase4Api = PHASE4_SCALE_SLO_CONFIGS.find((slo) => slo.name === 'api_latency_p95');
    expect(phase4Api).toBeDefined();
    if (!phase4Api) return;

    const rawSamples = [Number.NaN, -10, 150, 120, 195];
    const snapshot = [...rawSamples];
    expect(calculateDeterministicPercentile([], 0.95)).toBe(0);
    expect(calculateDeterministicPercentile(rawSamples, 0.95)).toBe(195);
    expect(rawSamples).toEqual(snapshot);

    const passEval = evaluateLatencySamplesSlo(phase4Api, [80, 110, 150, 185, 199]);
    expect(passEval.passed).toBe(true);
    expect(passEval.measuredValue).toBe(199);

    const failEval = evaluateLatencySamplesSlo(phase4Api, [80, 110, 150, 185, 200]);
    expect(failEval.passed).toBe(false);
    expect(failEval.measuredValue).toBe(200);

    const emptyEval = evaluateLatencySamplesSlo(phase4Api, []);
    expect(emptyEval.passed).toBe(false);

    const noBaselineLenient = evaluateSloMeasurement(phase4Api, undefined, 'no baseline');
    expect(noBaselineLenient.passed).toBe(true);
    const noBaselineStrict = evaluateSloMeasurement(phase4Api, undefined, 'no baseline', {
      strictNoBaseline: true,
    });
    expect(noBaselineStrict.passed).toBe(false);

    expect(resolvePerfTargetUrl(undefined)).toBeNull();
    expect(resolvePerfTargetUrl('http://localhost:3000/api/health')).toBe('http://localhost:3000');
    expect(resolvePerfTargetUrl('https://staging-sophia.example.com/api/health')).toBe(
      'https://staging-sophia.example.com',
    );
    expect(() =>
      resolvePerfTargetUrl('https://sophia-ai-factory.minhlong-rice.workers.dev'),
    ).toThrow('blocks production');
    expect(() =>
      resolvePerfTargetUrl('https://sophia-ai-factory.agencyos-openclaw.workers.dev'),
    ).toThrow('blocks production');
    expect(() => resolvePerfTargetUrl(`https://${RETIRED_HOST}`)).toThrow('blocks production');
    expect(() => resolvePerfTargetUrl('http://staging-sophia.example.com')).toThrow('HTTPS');
    expect(() => resolvePerfTargetUrl('https://operator@staging-sophia.example.com')).toThrow(
      'embedded credentials',
    );

    // SQL interpolation immune to $& patterns and second-order ?1 substitution
    const sql = interpolateD1Sql('SELECT * FROM slo_burn WHERE slo_name = ?1 AND year_month = ?2', [
      "a'$&b",
      '?1-2026-12',
    ]);
    expect(sql).toBe("SELECT * FROM slo_burn WHERE slo_name = 'a''$&b' AND year_month = '?1-2026-12'");
    expect(() => interpolateD1Sql('SELECT ?1', [Number.NaN])).toThrow('must be finite');
  });
});

describe('Cloudflare Worker .open-next/worker.js Gzip Bundle Budget', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('classifies ok (< 9.5 MiB), warning (9.5..10.0 MiB), and critical (>= 10.0 MiB) and separates gate exit codes', () => {
    expect(WORKER_GZIP_WARNING_MIB).toBe(9.5);
    expect(WORKER_GZIP_CRITICAL_MIB).toBe(10.0);

    const okReport = evaluateWorkerGzipBudget(
      Math.floor(9.4 * BYTES_PER_MIB),
      20 * BYTES_PER_MIB,
      '.open-next/worker.js',
    );
    expect(okReport.status).toBe('ok');
    expect(shouldFailBundleGate({ violations: [], cfWorkerEntryBudget: okReport })).toBe(false);

    const warningReport = evaluateWorkerGzipBudget(
      Math.ceil(9.5 * BYTES_PER_MIB),
      24 * BYTES_PER_MIB,
      '.open-next/worker.js',
    );
    expect(warningReport.status).toBe('warning');
    expect(warningReport.message).toContain('approaching 10.0 MiB gzip limit');
    // Warning is advisory (exit 0); only critical (>= 10.0 MiB) or route violations block release
    expect(shouldFailBundleGate({ violations: [], cfWorkerEntryBudget: warningReport })).toBe(false);

    // Observed deploy.yml Stage 3a size: 10402.51 KiB (~10.159 MiB)
    const observedCriticalBytes = Math.round(10402.51 * 1024);
    const criticalReport = evaluateWorkerGzipBudget(
      observedCriticalBytes,
      30 * BYTES_PER_MIB,
      '.open-next/worker.js',
    );
    expect(criticalReport.status).toBe('critical');
    expect(criticalReport.gzMiB).toBeGreaterThan(10.0);
    expect(criticalReport.message).toContain('exceeds 10.0 MiB gzip critical limit');
    expect(shouldFailBundleGate({ violations: [], cfWorkerEntryBudget: criticalReport })).toBe(true);

    // Fail closed on invalid sizes or inverted thresholds
    expect(() =>
      evaluateWorkerGzipBudget(Number.NaN, 100, '.open-next/worker.js'),
    ).toThrow(RangeError);
    expect(() =>
      evaluateWorkerGzipBudget(100, -1, '.open-next/worker.js'),
    ).toThrow(RangeError);
    expect(() =>
      evaluateWorkerGzipBudget(100, 100, '.open-next/worker.js', {
        warningMiB: 12,
        criticalMiB: 10,
      }),
    ).toThrow(RangeError);
  });

  it('validates bundle-analyzer CLI flags strictly and enforces --require-worker for missing artifacts', () => {
    expect(parseBundleAnalyzerArgs(['--json', '--threshold=250', '--require-worker'])).toEqual({
      jsonOutput: true,
      thresholdKB: 250,
      requireWorker: true,
    });
    expect(() => parseBundleAnalyzerArgs(['--threshold=500abc'])).toThrow('positive integer');
    expect(() => parseBundleAnalyzerArgs(['--threshold=0'])).toThrow('positive integer');
    expect(() => parseBundleAnalyzerArgs(['--threshold=100', '--threshold=200'])).toThrow(
      'Duplicate --threshold',
    );
    expect(() => parseBundleAnalyzerArgs(['--bogus'])).toThrow('Unsupported flag');

    const tempRoot = mkdtempSync(join(tmpdir(), 'sophia-worker-budget-'));
    tempDirs.push(tempRoot);

    const missingPath = join(tempRoot, '.open-next', 'worker.js');
    const missingReport = analyzeWorkerArtifact(missingPath, tempRoot);
    expect(missingReport.exists).toBe(false);
    expect(missingReport.status).toBe('missing');
    expect(
      shouldFailBundleGate({ violations: [], cfWorkerEntryBudget: missingReport }, { requireWorker: false }),
    ).toBe(false);
    expect(
      shouldFailBundleGate({ violations: [], cfWorkerEntryBudget: missingReport }, { requireWorker: true }),
    ).toBe(true);

    const sampleWorkerPath = join(tempRoot, 'worker.js');
    writeFileSync(sampleWorkerPath, 'export default { fetch() { return new Response("ok"); } };\n');
    const realReport = analyzeWorkerArtifact(sampleWorkerPath, tempRoot);
    expect(realReport.exists).toBe(true);
    expect(realReport.status).toBe('ok');
    expect(realReport.rawBytes).toBeGreaterThan(0);
    expect(realReport.gzBytes).toBeGreaterThan(0);
    expect(formatSize(realReport.rawBytes)).toMatch(/B|KiB|MiB/);
  });
});
