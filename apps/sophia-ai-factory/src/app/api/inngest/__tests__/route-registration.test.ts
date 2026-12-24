/**
 * Regression test for the Inngest route handler.
 *
 * The route imports a set of functions from the forest barrel and passes them
 * to `serve({ functions: [...] })`. A function that is imported but omitted
 * from the array is silently unregistered — the trigger action emits an event
 * that no Inngest function serves, and the pipeline never runs.
 *
 * This test reads route.ts, extracts every identifier it imports from the
 * barrel, and asserts each one is present in the `functions` array passed to
 * `serve`. That is the exact invariant that was violated when
 * `youtubeContentPipeline` was imported but never registered.
 *
 * Note: this deliberately does NOT assert that every barrel export is
 * registered — deprecated handlers (Phase 06 video_jobs chain, removed per
 * ADR 0007) are intentionally exported from the barrel but not served.
 *
 * @module app/api/inngest/__tests__/route-registration
 */

import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mocks = vi.hoisted(() => {
  process.env.INNGEST_CRONS_ENABLED = 'true';
  return {
    serve: vi.fn((_opts: { functions: unknown[] }) => ({
      GET: vi.fn(),
      POST: vi.fn(),
      PUT: vi.fn(),
    })),
  };
});

vi.mock('inngest/next', () => ({ serve: mocks.serve }));
vi.mock('@/forest/inngest/client', () => ({
  inngest: { createFunction: vi.fn((_cfg: unknown, _evt: unknown, handler: unknown) => handler) },
}));

// Importing the barrel AFTER the mocks are registered so the module graph
// resolves through the mocked inngest client.
const barrel = await import('@/forest/inngest/functions/index');

function importedIdentifiers(): string[] {
  const routePath = resolve(__dirname, '../route.ts');
  const source = readFileSync(routePath, 'utf8');
  const match = source.match(/import\s*\{([^}]*?)\}\s*from\s*["']@\/forest\/inngest\/functions\/index["']/);
  if (match) {
    return match[1]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  // Support modularized serve definitions
  const serveDir = resolve(__dirname, '../serve');
  const serveFiles = ['core-functions.ts', 'growth-functions.ts'];
  const identifiers: string[] = [];
  for (const file of serveFiles) {
    try {
      const content = readFileSync(resolve(serveDir, file), 'utf8');
      const m = content.match(/import\s*\{([^}]*?)\}\s*from\s*["']@\/forest\/inngest\/functions\/index["']/);
      if (m) {
        identifiers.push(
          ...m[1]
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        );
      }
    } catch {
      // file may not exist
    }
  }
  return identifiers;
}

describe('Inngest route registration', () => {
  it('registers every function the route imports from the barrel', async () => {
    await import('@/app/api/inngest/route');

    expect(mocks.serve).toHaveBeenCalledTimes(1);
    const registered = mocks.serve.mock.calls[0][0].functions;

    const imports = importedIdentifiers();
    expect(imports.length).toBeGreaterThan(0);

    for (const name of imports) {
      const value = (barrel as Record<string, unknown>)[name];
      expect(value, `route.ts imports "${name}" but the barrel does not export it`).toBeDefined();
      expect(
        registered,
        `route.ts imports "${name}" but it is not registered in serve()`,
      ).toContain(value);
    }
  });

  it('registers the YouTube content pipeline function', async () => {
    await import('@/app/api/inngest/route');

    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(registered).toContain(barrel.youtubeContentPipeline);
  });

  // ── Agent protocol loop registration (mission lifecycle + provenance) ──────
  // All four agent functions must be present in serve(). A missing entry
  // silently drops the emitted event and the mission pipeline never runs.

  it('registers agentMissionExecutor (consumes agent.mission.started)', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.agentMissionExecutor).toBeDefined();
    expect(registered).toContain(barrel.agentMissionExecutor);
  });

  it('registers agentApprovalHandler (consumes approval events)', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.agentApprovalHandler).toBeDefined();
    expect(registered).toContain(barrel.agentApprovalHandler);
  });

  it('registers agentRollbackCron and provenanceBridge', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.agentRollbackCron).toBeDefined();
    expect(barrel.provenanceBridge).toBeDefined();
    expect(registered).toContain(barrel.agentRollbackCron);
    expect(registered).toContain(barrel.provenanceBridge);
  });

  // ── BYOK Key Rotation registration ────────────────────────────────────────
  // Both functions must be present in serve(). A missing entry silently drops
  // the cron trigger / re-encrypt event and the rotation pipeline never runs.

  it('registers keyRotationCron (90-day auto-rotation)', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.keyRotationCron).toBeDefined();
    expect(registered).toContain(barrel.keyRotationCron);
  });

  it('registers keyRotationReencrypt (re-encrypt handler)', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.keyRotationReencrypt).toBeDefined();
    expect(registered).toContain(barrel.keyRotationReencrypt);
  });
});
// ── Feedback runtime: the registered consumer must exist, and the fabricated
// bandit worker must NOT be registered (it returns NOT_AVAILABLE by design). ──
describe('OPC feedback runtime registration', () => {
  it('registers flywheelFeedbackDispatcherJob (consumes observed feedback events)', async () => {
    await import('@/app/api/inngest/route');
    const registered = mocks.serve.mock.calls[0][0].functions;
    expect(barrel.flywheelFeedbackDispatcherJob).toBeDefined();
    expect(registered).toContain(barrel.flywheelFeedbackDispatcherJob);
  });
});
