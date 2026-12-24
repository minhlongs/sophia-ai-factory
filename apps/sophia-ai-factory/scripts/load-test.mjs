#!/usr/bin/env node
/**
 * load-test.mjs — Basic GET load probe for local or explicitly approved staging targets
 * Usage:
 *   node scripts/load-test.mjs <url> [concurrency 1-100] [requestsPerWorker 1-100] [--target-p95-ms=200] [--phase4] [--json]
 *
 * Example: node scripts/load-test.mjs http://localhost:3000 100 10 --target-p95-ms=200 --json
 * Remote staging requires SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load.
 */
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import {
  evaluateLoadTestGate,
  parseLoadTestArgs,
} from './load-test-target.mjs';

export async function runLoadTest(options) {
  const { url, concurrency, requestsPerWorker, targetP95Ms, jsonOutput } = options;

  if (!jsonOutput) {
    process.stdout.write(`Load test: ${url}\n`);
    process.stdout.write(`Concurrency: ${concurrency}, Requests per worker: ${requestsPerWorker}\n`);
    process.stdout.write(`Total requests: ${concurrency * requestsPerWorker}\n`);
    if (targetP95Ms !== null) {
      process.stdout.write(`Target p95: < ${targetP95Ms}ms\n`);
    }
    process.stdout.write('---\n');
  }

  let completed = 0;
  let errors = 0;
  const durations = [];

  async function makeRequest() {
    const start = Date.now();
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });
      if (res.body && typeof res.body.cancel === 'function') {
        await res.body.cancel();
      } else if (typeof res.arrayBuffer === 'function') {
        await res.arrayBuffer();
      }
      const duration = Date.now() - start;
      durations.push(duration);
      const isRedirect = res.status >= 300 && res.status < 400;
      if (!res.ok || isRedirect) {
        errors += 1;
      }
      completed += 1;
    } catch (err) {
      const duration = Date.now() - start;
      durations.push(duration);
      errors += 1;
      completed += 1;
      if (!jsonOutput) {
        process.stderr.write(`Request error: ${err instanceof Error ? err.message : String(err)}\n`);
      }
    }
  }

  async function worker() {
    for (let i = 0; i < requestsPerWorker; i += 1) {
      await makeRequest();
    }
  }

  const start = Date.now();
  const workers = [];
  for (let i = 0; i < concurrency; i += 1) {
    workers.push(worker());
  }
  await Promise.all(workers);
  const totalTimeMs = Date.now() - start;

  const gate = evaluateLoadTestGate({
    durationsMs: durations,
    completed,
    errors,
    totalTimeMs,
    targetP95Ms,
  });

  const summary = {
    timestamp: new Date().toISOString(),
    target: url,
    concurrency,
    requestsPerWorker,
    totalRequests: concurrency * requestsPerWorker,
    ...gate,
  };

  if (jsonOutput) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } else {
    process.stdout.write('\n=== Results ===\n');
    process.stdout.write(`Total time: ${(summary.totalTimeMs / 1000).toFixed(2)}s\n`);
    process.stdout.write(`Completed: ${summary.completed}\n`);
    process.stdout.write(`Errors: ${summary.errors}\n`);
    process.stdout.write(`Req/sec: ${summary.requestsPerSecond.toFixed(2)}\n`);
    if (durations.length > 0) {
      const { p50, p95, p99, max } = summary.latencyMs;
      process.stdout.write(`Latency (ms): p50=${p50} p95=${p95} p99=${p99} max=${max}\n`);
    }
    if (summary.targetP95Ms !== null) {
      const verdict = summary.p95Passed ? 'PASS' : 'FAIL';
      process.stdout.write(
        `SLO Gate (p95 < ${summary.targetP95Ms}ms): ${verdict} (measured p95=${summary.latencyMs.p95}ms)\n`,
      );
    }
  }

  return summary;
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  let options;
  try {
    options = parseLoadTestArgs(process.argv.slice(2), process.env);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Load test configuration rejected: ${message}\n`);
    process.exit(1);
  }

  runLoadTest(options)
    .then((summary) => {
      process.exit(summary.passed ? 0 : 1);
    })
    .catch((err) => {
      process.stderr.write(`Fatal: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    });
}
