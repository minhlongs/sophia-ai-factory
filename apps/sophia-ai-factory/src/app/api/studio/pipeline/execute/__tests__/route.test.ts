import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../route';
import {
  CALCULATING_ENGINE_IDS,
  NON_CALCULATING_ENGINE_CLASSIFICATIONS,
  type CanonicalEngineTelemetry,
  type PipelineExecutionSummary,
} from '../engine-status-contract';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetWorkspaceROI = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/tree/roi', () => ({
  getWorkspaceROI: (...args: unknown[]) => mockGetWorkspaceROI(...args),
}));

interface PipelineSuccessBody {
  ok: boolean;
  executionMode: 'live' | 'demo';
  syntheticData: boolean;
  telemetrySource: 'live_d1' | 'customer_input' | 'default_sample';
  totalEngines: number;
  summary: PipelineExecutionSummary;
  results: CanonicalEngineTelemetry[];
}

describe('POST /api/studio/pipeline/execute — canonical engine status & input contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects malformed JSON with HTTP 400 instead of silently falling back to default_sample', async () => {
    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"grossUsd": 2500,',
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; error: string; issues?: Array<{ field: string; message: string }> };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('Malformed JSON');
    expect(body.issues?.[0]?.field).toBe('body');
  });

  it('rejects invalid payload with HTTP 400 and structured field issues', async () => {
    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'invalid_platform_xyz', grossUsd: -50 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; error: string; issues?: Array<{ field: string; message: string }> };
    expect(body.ok).toBe(false);
    expect(body.error).toBe('Invalid pipeline input payload');
    expect(body.issues?.length).toBeGreaterThanOrEqual(2);
  });

  it('accepts explicit grossUsd: 2500 as customer_input (never default_sample) and reconciles 24 calculating vs 15 non-calculating engines', async () => {
    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        script: 'Stop losing 40% on crypto exchange fees. Compare verified maker rebates in 30 seconds. #ad #affiliate',
        platform: 'tiktok',
        jurisdiction: 'VN',
        country: 'VN',
        grossUsd: 2500,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as PipelineSuccessBody;
    expect(body.ok).toBe(true);
    expect(body.executionMode).toBe('live');
    expect(body.syntheticData).toBe(false);
    expect(body.telemetrySource).toBe('customer_input');
    expect(body.totalEngines).toBe(39);
    expect(body.results).toHaveLength(39);

    // Exact 24 calculating vs 15 non-calculating classification
    expect(CALCULATING_ENGINE_IDS.size).toBe(24);
    expect(Object.keys(NON_CALCULATING_ENGINE_CLASSIFICATIONS)).toHaveLength(15);
    expect(body.summary.totalEngines).toBe(39);
    expect(body.summary.workflowCompletedCount).toBe(39);
    expect(body.summary.calculatedCount).toBe(24);
    expect(body.summary.nonCalculatingCount).toBe(15);
    expect(body.summary.byResultStatus).toEqual({
      calculated: 24,
      internal: 7,
      insufficient_data: 3,
      external_dependency_required: 3,
      authorization_required: 2,
      fixture_only: 0,
      failed: 0,
    });

    // Zero non-calculating engines may report state: 'passed'
    const nonCalcResults = body.results.filter((r) => r.resultStatus !== 'calculated');
    expect(nonCalcResults).toHaveLength(15);
    expect(nonCalcResults.every((r) => r.state !== 'passed')).toBe(true);
    expect(body.summary.passedCount).toBeLessThanOrEqual(24);

    // Financial engine uses explicit $2500 customer input
    const waterfall = body.results.find((r) => r.engineId === 'integer-cent-waterfall');
    expect(waterfall?.metricOutput).toContain('$1750.00');
    expect(waterfall?.dataProvenance).toBe('customer_input');
  });

  it('preserves genuine $0 workspace revenue as live_d1 and passes $0 to financial engine', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-zero', email: 'zero@example.test' });
    mockGetD1.mockResolvedValue({});
    mockResolveOrgId.mockResolvedValue('org-zero');
    mockGetWorkspaceROI.mockResolvedValue({ totalRevenueCents: 0, totalCostCents: 0, roi: 0, unitCount: 0 });

    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        script: 'Test zero revenue — SCENARIO_CRYPTO_SECURITY_VN_2026_MARKER',
        platform: 'facebook_reels',
        jurisdiction: 'EU',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as PipelineSuccessBody;
    expect(body.ok).toBe(true);
    expect(body.telemetrySource).toBe('live_d1');
    expect(body.syntheticData).toBe(false);
    expect(body.results).toHaveLength(39);
    const waterfall = body.results.find((r) => r.engineId === 'integer-cent-waterfall');
    expect(waterfall?.metricOutput).toContain('$0');
    expect(waterfall?.dataProvenance).toBe('live_d1');
  });

  it('rejects live execution with HTTP 400 when D1 telemetry is unavailable and grossUsd is omitted', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        script: 'Test unavailable telemetry',
        platform: 'tiktok',
        jurisdiction: 'VN',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; code?: string; error: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('LIVE_TELEMETRY_UNAVAILABLE');
  });

  it('allows default_sample ONLY in explicit demo executionMode with syntheticData: true', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const req = new NextRequest('http://127.0.0.1:8788/api/studio/pipeline/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        script: 'Demo mode sample campaign brief',
        platform: 'tiktok',
        jurisdiction: 'VN',
        executionMode: 'demo',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as PipelineSuccessBody;
    expect(body.ok).toBe(true);
    expect(body.executionMode).toBe('demo');
    expect(body.syntheticData).toBe(true);
    expect(body.telemetrySource).toBe('default_sample');
    expect(body.results).toHaveLength(39);
  });
});
