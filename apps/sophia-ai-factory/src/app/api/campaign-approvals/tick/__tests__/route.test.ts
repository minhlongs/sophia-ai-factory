/**
 * Pure Standalone Customer (`role = 'user'`, `tier = 'MASTER'`) Tick & BYOK Coverage Tests.
 *
 * Verifies:
 * 1. `POST /api/campaign-approvals/tick` works for a pure `role = 'user'` workspace owner
 *    (zero admin-only checks!), blocks unauthenticated (401) and foreign workspace (403).
 * 2. `sendApprovalContinuation` enqueues `dispatch:${approvalId}` in `opc_durable_workflows`,
 *    preserves `brollMode = 'motion_pro_i2v'`, and makes ZERO platform `inngest.send` calls.
 * 3. BYOK provider surface supports all required + optional providers including `inngest`.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { inngest } from '@/seed/inngest/client';
import { PROVIDERS } from '@/app/api/user/byok/byok-route-helpers';
import { validateProviderKey } from '@/tree/byok/key-format-validators';

const mockGetCurrentUser = vi.hoisted(() => vi.fn());
const mockVerifyWorkspaceAccess = vi.hoisted(() => vi.fn());
const mockGetD1 = vi.hoisted(() => vi.fn());
const mockAdvanceTenantDurableWorkflows = vi.hoisted(() => vi.fn());

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/workspace', () => ({
  verifyWorkspaceAccess: (...args: unknown[]) => mockVerifyWorkspaceAccess(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/forest/inngest/native-runner', () => ({
  advanceTenantDurableWorkflows: (...args: unknown[]) => mockAdvanceTenantDurableWorkflows(...args),
}));

import { POST } from '../route';
import { sendApprovalContinuation } from '@/tree/affiliate/approval/approval-continuation';

const MIGRATION_0542_SQL = readFileSync(
  resolve(process.cwd(), 'migrations/0542_opc_durable_workflows.sql'),
  'utf8',
);

function buildReq(body: unknown): NextRequest {
  return new NextRequest('https://aff.mekongmind.com/api/campaign-approvals/tick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/campaign-approvals/tick (Pure Standalone User)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue(createFakeD1());
    mockAdvanceTenantDurableWorkflows.mockResolvedValue({
      processed: 1,
      completed: 1,
      sleeping: 0,
      failed: 0,
      skippedLocked: 0,
      outcomes: [],
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await POST(buildReq({ workspaceId: 'org_alex' }));
    expect(res.status).toBe(401);
  });

  it('allows pure role=user MASTER workspace member to advance their own workflows', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_alex_master',
      email: 'alexnguyen2304@gmail.com',
      role: 'user',
    });
    mockVerifyWorkspaceAccess.mockResolvedValue(true);

    const res = await POST(
      buildReq({ workspaceId: '027465ad-bad7-4e27-af71-fe984a49fded', limit: 3 }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; processed: number; workspaceId: string };
    expect(json.ok).toBe(true);
    expect(json.processed).toBe(1);
    expect(json.workspaceId).toBe('027465ad-bad7-4e27-af71-fe984a49fded');
    expect(mockAdvanceTenantDurableWorkflows).toHaveBeenCalledTimes(1);
  });

  it('returns 403 when user tries to tick a foreign workspace', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user_alex_master',
      role: 'user',
    });
    mockVerifyWorkspaceAccess.mockResolvedValue(false);

    const res = await POST(buildReq({ workspaceId: 'foreign_org_999' }));
    expect(res.status).toBe(403);
    expect(mockAdvanceTenantDurableWorkflows).not.toHaveBeenCalled();
  });
});

describe('Pure BYOK Coverage & Zero-Inngest Approval Continuation', () => {
  it('supports all required and optional BYOK providers including fal-ai and optional inngest', () => {
    for (const required of [
      'openrouter',
      'anthropic',
      'elevenlabs',
      'fal-ai',
      'heygen',
      'd-id',
      'muapi',
      'replicate',
      's3_storage',
      'social_relay',
      'youtube_oauth',
      'tiktok_oauth',
      'instagram_oauth',
      'inngest',
    ] as const) {
      expect(PROVIDERS).toContain(required);
    }
    expect(validateProviderKey('inngest', 'evt_byok_valid_key_12345').ok).toBe(true);
    expect(validateProviderKey('inngest', 'short').ok).toBe(false);
    expect(
      validateProviderKey(
        'tiktok_oauth',
        JSON.stringify({ clientKey: 'aw123456', clientSecret: 'tt_secret_12345678' }),
      ).ok,
    ).toBe(true);
    expect(
      validateProviderKey(
        'instagram_oauth',
        JSON.stringify({ appId: '1234567890', appSecret: 'ig_secret_12345678' }),
      ).ok,
    ).toBe(true);
  });

  it('enqueues dispatch:<approvalId> into opc_durable_workflows with brollMode and 0 platform inngest.send calls', async () => {
    const db = createFakeD1();
    const stripped = MIGRATION_0542_SQL.replace(/^\s*--.*$/gm, '');
    for (const sql of stripped.split(';').map((s) => s.trim()).filter(Boolean)) {
      await db.prepare(sql).run();
    }
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS affiliate_offers (
           id TEXT PRIMARY KEY,
           tenant_id TEXT NOT NULL,
           network_id TEXT,
           external_id TEXT,
           product_url TEXT NOT NULL,
           destination_url TEXT,
           status TEXT NOT NULL,
           commission_terms TEXT,
           niche TEXT,
           region TEXT,
           language TEXT,
           commission_fixed_usd REAL
         )`,
      )
      .run();
    await db
      .prepare(
        `INSERT INTO affiliate_offers
           (id, tenant_id, network_id, external_id, product_url, destination_url, status, commission_terms, niche, region, language, commission_fixed_usd)
         VALUES ('off_1', 'ws_pure_1', 'partnerstack', 'ext_1', 'https://example.com/saas', 'https://example.com/saas', 'active', '30% recurring', 'saas_global', 'US', 'en', 30)`,
      )
      .run();

    const inngestSpy = vi.spyOn(inngest, 'send').mockResolvedValue({ ids: ['should_not_run'] } as never);
    delete process.env.ENABLE_PLATFORM_INNGEST;

    const result = await sendApprovalContinuation(db as unknown as D1Database, 'ws_pure_1', {
      id: 'app_motion_1',
      tenantId: 'ws_pure_1',
      campaignId: 'nvp_motion_1',
      niche: 'saas_global',
      jurisdiction: 'US_FTC',
      status: 'approved',
      approvalPayloadHash: 'hash_abc',
      approvedBy: 'user_pure_1',
      approvedAtMs: Date.now(),
      payloadJson: null,
      dispatchJson: JSON.stringify({
        userId: 'user_pure_1',
        offerId: 'off_1',
        niche: 'saas_global',
        blueprintId: 'saas_pain_proof_30s',
        productName: 'Sophia Test SaaS',
        productUrl: 'https://example.com/saas',
        jurisdiction: 'US_FTC',
        brollMode: 'motion_pro_i2v',
        estimatedCommissionUsd: 30,
      }),
      expiresAtMs: Date.now() + 86_400_000,
      revokedBy: null,
      revokedAtMs: null,
      executedAtMs: null,
      rejectionReason: null,
      createdAtMs: Date.now(),
    });

    expect(result.ok).toBe(true);
    expect(inngestSpy).not.toHaveBeenCalled();

    const row = await db
      .prepare('SELECT id, workflow_name, status, event_json FROM opc_durable_workflows WHERE id = ?')
      .bind('dispatch:app_motion_1')
      .first<{ id: string; workflow_name: string; status: string; event_json: string }>();
    expect(row?.id).toBe('dispatch:app_motion_1');
    expect(row?.workflow_name).toBe('niche-video-dispatcher');
    expect(row?.status).toBe('pending');
    const eventData = JSON.parse(row!.event_json) as { brollMode?: string };
    expect(eventData.brollMode).toBe('motion_pro_i2v');
    inngestSpy.mockRestore();
  });
});
