// @vitest-environment node
/**
 * Route & Flag unit tests for /api/publish-gate and FEATURE_B2_COMPLIANCE_PUBLISH_GATE.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite-d1';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockVerifyWorkspaceAccess = vi.fn();
const mockVerifyWorkspaceRole = vi.fn();
const mockGetD1 = vi.fn();
const mockVerifyCsrfToken = vi.fn();
const mockInngestSend = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
  verifyWorkspaceAccess: (...args: unknown[]) => mockVerifyWorkspaceAccess(...args),
  verifyWorkspaceRole: (...args: unknown[]) => mockVerifyWorkspaceRole(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/security/csrf', () => ({
  verifyCsrfToken: (...args: unknown[]) => mockVerifyCsrfToken(...args),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: (...args: unknown[]) => mockInngestSend(...args),
  },
}));

import { isB2CompliancePublishGateEnabled } from '@/seed/config/flags';
import { GET, POST } from '../route';

const B2_MIGRATION_SQL = fs.readFileSync(
  path.resolve(__dirname, '../../../../../migrations/0516_b2_compliance_publish_gate.sql'),
  'utf8',
);

function makeNextReq(method: 'GET' | 'POST', body?: unknown, query = ''): NextRequest {
  return new Request(`https://localhost/api/publish-gate${query}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }) as unknown as NextRequest;
}

describe('FEATURE_B2_COMPLIANCE_PUBLISH_GATE flag & /api/publish-gate route', () => {
  const originalFlag = process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE;
  const originalInngestKey = process.env.INNGEST_EVENT_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE;
    delete process.env.INNGEST_EVENT_KEY;
  });

  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE;
    } else {
      process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = originalFlag;
    }
    if (originalInngestKey === undefined) {
      delete process.env.INNGEST_EVENT_KEY;
    } else {
      process.env.INNGEST_EVENT_KEY = originalInngestKey;
    }
  });

  it('defaults FEATURE_B2_COMPLIANCE_PUBLISH_GATE to false and enables only on exact "true"', () => {
    expect(isB2CompliancePublishGateEnabled()).toBe(false);
    process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = '1';
    expect(isB2CompliancePublishGateEnabled()).toBe(false);
    process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = 'true';
    expect(isB2CompliancePublishGateEnabled()).toBe(true);
  });

  it('returns 404 FEATURE_DISABLED on GET and POST when flag is off', async () => {
    const getRes = await GET(makeNextReq('GET'));
    const postRes = await POST(makeNextReq('POST', { action: 'create' }));
    expect(getRes.status).toBe(404);
    expect(postRes.status).toBe(404);
    expect(await getRes.json()).toEqual({ error: 'FEATURE_DISABLED' });
    expect(await postRes.json()).toEqual({ error: 'FEATURE_DISABLED' });
  });

  it('returns 401 when unauthenticated and 503 when D1 is unavailable', async () => {
    process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = 'true';
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const unauthRes = await GET(makeNextReq('GET'));
    expect(unauthRes.status).toBe(401);

    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1' });
    mockGetD1.mockResolvedValueOnce(null);
    const d1DownRes = await GET(makeNextReq('GET'));
    expect(d1DownRes.status).toBe(503);
  });

  it('delegates GET list and POST CSRF/RBAC checks through live route dependencies', async () => {
    process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = 'true';
    const fakeD1 = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          all: vi.fn(async () => ({ results: [] })),
        })),
      })),
    };
    mockGetCurrentUser.mockResolvedValue({ id: 'user_1' });
    mockGetD1.mockResolvedValue(fakeD1);
    mockResolveOrgId.mockResolvedValue('org_1');
    mockVerifyWorkspaceAccess.mockResolvedValue(true);
    mockVerifyWorkspaceRole.mockResolvedValue(true);
    mockVerifyCsrfToken.mockResolvedValue(false);

    const getRes = await GET(makeNextReq('GET'));
    expect(getRes.status).toBe(200);
    expect(mockVerifyWorkspaceAccess).toHaveBeenCalledWith('org_1', 'user_1', fakeD1);

    const postCsrfFail = await POST(makeNextReq('POST', { action: 'create' }));
    expect(postCsrfFail.status).toBe(403);

    mockVerifyCsrfToken.mockResolvedValueOnce(true);
    mockVerifyWorkspaceRole.mockResolvedValueOnce(false);
    const postViewerFail = await POST(makeNextReq('POST', { action: 'create' }));
    expect(postViewerFail.status).toBe(403);
  });

  it('LOCAL_FIXTURE_ENABLED: authorized customer completes approval workflow persisting record distinct from publish_ledger', async () => {
    process.env.FEATURE_B2_COMPLIANCE_PUBLISH_GATE = 'true';
    const d1 = new NodeSqliteD1Database(':memory:');
    await d1.exec(B2_MIGRATION_SQL);

    mockGetCurrentUser.mockResolvedValue({ id: 'user_admin_1' });
    mockGetD1.mockResolvedValue(d1);
    mockResolveOrgId.mockResolvedValue('org_fixture_1');
    mockVerifyWorkspaceAccess.mockResolvedValue(true);
    mockVerifyWorkspaceRole.mockResolvedValue(true);
    mockVerifyCsrfToken.mockResolvedValue(true);

    // 1. Create publish gate request
    const createRes = await POST(
      makeNextReq('POST', {
        action: 'create',
        payload: {
          campaignId: 'camp_b3_01',
          mediaArtifactId: 'art_b3_01',
          mediaContentDigest: `sha256:${'1'.repeat(64)}`,
          mediaDurationSec: 30,
          platform: 'tiktok',
          destinationAccountId: 'tt_acc_01',
          destinationAccountHandle: '@fixture',
          caption: 'Compliance publish gate approval test',
          payloadVersion: 1,
          publicationMode: 'MOCK_ONLY',
          compliance: {
            aiSyntheticDisclosure: true,
            commercialDisclosure: false,
            tiktok: {
              privacyLevel: 'SELF_ONLY',
              commercialContentToggle: false,
              brandOrganicToggle: false,
              brandContentToggle: false,
              isAigc: true,
              musicUsageConfirmed: true,
              brandedContentPolicyConfirmed: false,
              allowComment: true,
              allowDuet: false,
              allowStitch: false,
            },
          },
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      record: { requestId: string; state: string; payloadDigestSha256: string };
    };
    expect(createdBody.record.state).toBe('PREFLIGHT_REQUIRED');

    // 2. Run preflight
    const preflightRes = await POST(
      makeNextReq('POST', {
        action: 'preflight',
        requestId: createdBody.record.requestId,
      }),
    );
    expect(preflightRes.status).toBe(200);
    const preflightBody = (await preflightRes.json()) as {
      record: { state: string };
    };
    expect(preflightBody.record.state).toBe('READY_FOR_REVIEW');

    // 3. Submit for human approval
    const submitRes = await POST(
      makeNextReq('POST', {
        action: 'submit_for_approval',
        requestId: createdBody.record.requestId,
      }),
    );
    expect(submitRes.status).toBe(200);
    const submitBody = (await submitRes.json()) as {
      record: {
        state: string;
        approvalNonce: string;
        approvalVersion: number;
        payloadDigestSha256: string;
      };
    };
    expect(submitBody.record.state).toBe('AWAITING_HUMAN_APPROVAL');
    expect(submitBody.record.approvalNonce).toBeTruthy();

    // 4. Approve
    const approveRes = await POST(
      makeNextReq('POST', {
        action: 'approve',
        requestId: createdBody.record.requestId,
        approvalNonce: submitBody.record.approvalNonce,
        payloadDigestSha256: submitBody.record.payloadDigestSha256,
        approvalVersion: submitBody.record.approvalVersion,
      }),
    );
    expect(approveRes.status).toBe(200);
    const approveBody = (await approveRes.json()) as {
      record: { state: string; approvedByUserId: string; approvedAtIso: string };
    };
    expect(approveBody.record.state).toBe('APPROVED');
    expect(approveBody.record.approvedByUserId).toBe('user_admin_1');
    expect(approveBody.record.approvedAtIso).toBeTruthy();

    // 5. Verify persisted record in b2_publish_gate_requests & events (distinct from publish_ledger)
    const persistedRow = await d1
      .prepare('SELECT request_id, state, approved_by_user_id FROM b2_publish_gate_requests WHERE request_id = ?1')
      .bind(createdBody.record.requestId)
      .first<{ request_id: string; state: string; approved_by_user_id: string }>();
    expect(persistedRow).toEqual({
      request_id: createdBody.record.requestId,
      state: 'APPROVED',
      approved_by_user_id: 'user_admin_1',
    });

    const tables = await d1
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'publish_ledger'")
      .all<{ name: string }>();
    expect(tables.results).toHaveLength(0);

    // 6. Verify GET returns the approved record and audit events
    const getRes = await GET(
      makeNextReq('GET', undefined, `?requestId=${encodeURIComponent(createdBody.record.requestId)}`),
    );
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as {
      record: { state: string };
      events: Array<{ eventType: string }>;
    };
    expect(getBody.record.state).toBe('APPROVED');
    expect(getBody.events.length).toBeGreaterThanOrEqual(4);
  });
});
