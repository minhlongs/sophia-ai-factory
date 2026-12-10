const RETIRED_DOMAIN_SUFFIX = ['agencyos', 'network'].join('.');
const PRODUCTION_HOSTS = new Set([
  'sophia-ai-factory.minhlong-rice.workers.dev',
  'www.sophia-ai-factory.minhlong-rice.workers.dev',
  'sophia-ai-factory.agencyos-openclaw.workers.dev',
  'www.sophia-ai-factory.agencyos-openclaw.workers.dev',
  `sophia.${RETIRED_DOMAIN_SUFFIX}`,
  `www.sophia.${RETIRED_DOMAIN_SUFFIX}`,
]);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export const PHASE4_MAX_CONCURRENCY = 100;
export const PHASE4_MAX_REQUESTS_PER_WORKER = 100;
export const PHASE4_DEFAULT_TARGET_P95_MS = 200;
export const MAX_TARGET_P95_MS = 60_000;

function percentileFromSorted(sortedValues, percentile) {
  if (sortedValues.length === 0) return 0;
  const clamped = Math.min(1, Math.max(0, Number.isFinite(percentile) ? percentile : 0));
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil(sortedValues.length * clamped) - 1),
  );
  return sortedValues[index];
}

export function calculatePercentile(values, percentile) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const finite = values
    .filter((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);
  return percentileFromSorted(finite, percentile);
}

/**
 * @param {{
 *   durationsMs: number[];
 *   completed: number;
 *   errors: number;
 *   totalTimeMs: number;
 *   targetP95Ms?: number | null;
 * }} input
 */
export function evaluateLoadTestGate({
  durationsMs,
  completed,
  errors,
  totalTimeMs,
  targetP95Ms = null,
}) {
  const safeCompleted = Number.isFinite(completed) && completed > 0 ? completed : 0;
  const safeErrors = Number.isFinite(errors) && errors > 0 ? errors : 0;
  const safeTotalTimeMs = Number.isFinite(totalTimeMs) && totalTimeMs > 0 ? totalTimeMs : 0;
  const sortedDurations = Array.isArray(durationsMs)
    ? durationsMs
      .filter((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0)
      .sort((a, b) => a - b)
    : [];

  const latencyMs = {
    p50: percentileFromSorted(sortedDurations, 0.5),
    p95: percentileFromSorted(sortedDurations, 0.95),
    p99: percentileFromSorted(sortedDurations, 0.99),
    max: sortedDurations.length > 0 ? sortedDurations[sortedDurations.length - 1] : 0,
  };

  const requestsPerSecond = safeTotalTimeMs > 0
    ? Number(((safeCompleted / safeTotalTimeMs) * 1000).toFixed(2))
    : 0;
  const errorRate = safeCompleted > 0 ? Number((safeErrors / safeCompleted).toFixed(4)) : 0;
  const hasTarget = targetP95Ms !== null && targetP95Ms !== undefined;
  const p95Passed = !hasTarget || (sortedDurations.length > 0 && latencyMs.p95 < targetP95Ms);
  const passed = safeCompleted > 0 && safeErrors === 0 && p95Passed;

  return {
    completed: safeCompleted,
    errors: safeErrors,
    errorRate,
    totalTimeMs: safeTotalTimeMs,
    requestsPerSecond,
    latencyMs,
    targetP95Ms: hasTarget ? targetP95Ms : null,
    p95Passed,
    passed,
  };
}

export function parseLoadTestArgs(argv, env = process.env) {
  const positional = [];
  let targetP95Ms = null;
  let seenTargetP95 = false;
  let jsonOutput = false;
  let phase4Profile = false;

  for (const arg of argv) {
    if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--phase4') {
      phase4Profile = true;
    } else if (arg.startsWith('--target-p95-ms=')) {
      if (seenTargetP95) {
        throw new Error('Duplicate --target-p95-ms flag is not allowed.');
      }
      seenTargetP95 = true;
      const rawValue = arg.slice('--target-p95-ms='.length);
      if (!/^\d+(?:\.\d+)?$/.test(rawValue)) {
        throw new Error(`target-p95-ms must be a positive number up to ${MAX_TARGET_P95_MS}.`);
      }
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_TARGET_P95_MS) {
        throw new Error(`target-p95-ms must be a positive number up to ${MAX_TARGET_P95_MS}.`);
      }
      targetP95Ms = parsed;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unsupported flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length < 1 || positional.length > 3) {
    throw new Error(
      `Usage: node scripts/load-test.mjs <local-or-staging-origin> [concurrency 1-${PHASE4_MAX_CONCURRENCY}] [requestsPerWorker 1-${PHASE4_MAX_REQUESTS_PER_WORKER}] [--target-p95-ms=${PHASE4_DEFAULT_TARGET_P95_MS}] [--phase4] [--json]`,
    );
  }

  if (positional.length >= 2 && positional[1] === '') {
    throw new Error(`concurrency must be an integer from 1 to ${PHASE4_MAX_CONCURRENCY}.`);
  }
  if (positional.length === 3 && positional[2] === '') {
    throw new Error(`requestsPerWorker must be an integer from 1 to ${PHASE4_MAX_REQUESTS_PER_WORKER}.`);
  }

  const url = validateLoadTestTarget(positional[0], env?.SOPHIA_STAGING_LOAD_CONFIRM);
  const concurrency = boundedLoadInteger(
    positional[1],
    10,
    1,
    PHASE4_MAX_CONCURRENCY,
    'concurrency',
  );
  const requestsPerWorker = boundedLoadInteger(
    positional[2],
    50,
    1,
    PHASE4_MAX_REQUESTS_PER_WORKER,
    'requestsPerWorker',
  );

  if (phase4Profile && targetP95Ms === null) {
    targetP95Ms = PHASE4_DEFAULT_TARGET_P95_MS;
  }

  return {
    url,
    concurrency,
    requestsPerWorker,
    targetP95Ms,
    jsonOutput,
  };
}

export function validateLoadTestTarget(value, remoteConfirmation) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('Load test target must be an absolute URL.');
  }
  if (/[\s\\@?#%]/.test(value)) {
    throw new Error('Load test target must be an absolute origin URL without paths, queries, credentials, or encoded characters.');
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Load test target must be an absolute URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Load test target must use HTTP (localhost) or HTTPS.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('Load test target must not contain embedded credentials.');
  }
  if (parsed.pathname !== '/' || parsed.search !== '' || parsed.hash !== '') {
    throw new Error('Load test target must be an origin-only URL without path, query, or fragment.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.+$/, '');
  if (PRODUCTION_HOSTS.has(hostname)) {
    throw new Error('Load tests against Sophia production are disabled. Use localhost or an approved staging origin.');
  }
  if (LOCAL_HOSTS.has(hostname)) {
    return parsed.origin;
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Remote load test targets must use HTTPS.');
  }
  if (remoteConfirmation !== 'run-staging-load') {
    throw new Error('Remote load tests require SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load.');
  }
  return parsed.origin;
}

export function boundedLoadInteger(value, fallback, minimum, maximum, label) {
  if (value === undefined || value === '') return fallback;
  if (typeof value === 'string' && !/^\d+$/.test(value)) {
    throw new Error(`${label} must be an integer from ${minimum} to ${maximum}.`);
  }
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${label} must be an integer from ${minimum} to ${maximum}.`);
  }
  return number;
}

export function boundedLoadDuration(value, fallback, maximumSeconds, label) {
  const duration = value === undefined || value === '' ? fallback : value;
  const match = /^(\d+)(s|m)$/.exec(duration);
  if (!match) throw new Error(`${label} must use seconds or minutes (for example 30s or 10m).`);
  const seconds = Number(match[1]) * (match[2] === 'm' ? 60 : 1);
  if (seconds < 1 || seconds > maximumSeconds) {
    throw new Error(`${label} must not exceed ${maximumSeconds} seconds.`);
  }
  return duration;
}

function parseK6DurationSeconds(value, label) {
  const duration = String(value || '');
  const matcher = /(\d+(?:\.\d+)?)(ms|h|m|s)/g;
  const factors = { ms: 0.001, s: 1, m: 60, h: 3600 };
  let seconds = 0;
  let consumed = 0;
  for (const match of duration.matchAll(matcher)) {
    if (match.index !== consumed) throw new Error(`${label} has an unsupported k6 duration.`);
    seconds += Number(match[1]) * factors[match[2]];
    consumed += match[0].length;
  }
  if (consumed !== duration.length || consumed === 0) {
    throw new Error(`${label} has an unsupported k6 duration.`);
  }
  return seconds;
}

/** Validate k6's consolidated options, including CLI overrides, before VUs start. */
export function validateK6EffectiveOptions(scenarios, maximumVus, maximumDurationSeconds) {
  if (!scenarios || typeof scenarios !== 'object' || Object.keys(scenarios).length === 0) {
    throw new Error('k6 effective options contain no scenarios.');
  }

  for (const [name, scenario] of Object.entries(scenarios)) {
    let peakVus;
    let activeSeconds;
    let rampDownSeconds = 0;

    if (scenario.executor === 'constant-vus') {
      peakVus = scenario.vus;
      activeSeconds = parseK6DurationSeconds(scenario.duration, `${name} duration`);
    } else if (scenario.executor === 'ramping-vus') {
      if (!Array.isArray(scenario.stages) || scenario.stages.length === 0) {
        throw new Error(`${name} has no supported k6 stages.`);
      }
      peakVus = Math.max(scenario.startVUs || 0, ...scenario.stages.map((stage) => stage.target));
      activeSeconds = scenario.stages.reduce(
        (total, stage) => total + parseK6DurationSeconds(stage.duration, `${name} stage duration`),
        0,
      );
      rampDownSeconds = scenario.gracefulRampDown == null
        ? 30
        : parseK6DurationSeconds(scenario.gracefulRampDown, `${name} graceful ramp-down`);
    } else {
      throw new Error(`${name} uses unsupported executor ${scenario.executor}; refusing unbounded profile options.`);
    }

    const vus = Number(peakVus);
    if (!Number.isInteger(vus) || vus < 1 || vus > maximumVus) {
      throw new Error(`${name} effective peak VUs must be from 1 to ${maximumVus}.`);
    }
    const gracefulStopSeconds = scenario.gracefulStop == null
      ? 30
      : parseK6DurationSeconds(scenario.gracefulStop, `${name} graceful stop`);
    if (activeSeconds + rampDownSeconds + gracefulStopSeconds > maximumDurationSeconds) {
      throw new Error(`${name} effective runtime must not exceed ${maximumDurationSeconds} seconds including graceful shutdown.`);
    }
  }
}
