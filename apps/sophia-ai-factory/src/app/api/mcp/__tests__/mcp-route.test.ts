import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { ApiKeyInfo } from '@/forest/api-keys/d1-store';

const verifyApiKeyMock = vi.fn();
const getUserTierMock = vi.fn();

vi.mock('@/forest/api-keys/d1-store', () => ({
  verifyApiKey: (...args: unknown[]) => verifyApiKeyMock(...args),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => getUserTierMock(...args),
}));

import { GET, POST } from '@/app/api/mcp/route';
import {
  computeReplayProofRequestHmacHex,
  generateSessionHmacKeyB64Url,
  generateSovereignEd25519KeyPairWebCrypto,
  issueEdgeSovereignLeaseToken,
} from '@/tree/mcp-video-agent/sovereign-moat';

const firstMock = vi.fn();
const bindMock = vi.fn(() => ({ first: firstMock }));
const prepareMock = vi.fn(() => ({ bind: bindMock }));
const MOCK_DB = { prepare: prepareMock } as unknown as D1Database;

const VALID_API_KEY_INFO: ApiKeyInfo = {
  id: 'k-id-42',
  keyId: 'kid_01',
  prefix: 'sk_live_kid_01...',
  name: 'Sophia Video MCP Agent',
  permissions: ['mcp:*'],
  rateLimitPerMin: 60,
  createdAt: 1_766_000_000,
  expiresAt: null,
  revokedAt: null,
  lastUsedAt: null,
};

function setMockD1(db: D1Database | null) {
  const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
  if (db) {
    g.__env = { DB: db };
  } else {
    delete g.__env;
  }
}

function makeMcpPost(body: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest('https://aff.mekongmind.com/api/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body,
  });
}

describe('/api/mcp route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockResolvedValue(VALID_API_KEY_INFO);
    getUserTierMock.mockResolvedValue('MASTER');
    firstMock.mockResolvedValue({ owner_id: 'owner_tenant_42' });
  });

  afterEach(() => {
    setMockD1(null);
  });

  it('GET /api/mcp returns public capability metadata without leaking secrets', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.protocolVersion).toBe('2025-03-26');
    expect(json.serverInfo).toEqual({
      name: 'sophia-video-affiliate-mcp',
      version: '1.0.0',
    });
    expect(json.auth).toBe('Bearer raas_user_api_keys');
    expect(json.toolsCount).toBe(15);
  });

  it('POST /api/mcp fails closed 401 when Bearer header is missing, malformed, or cookie-only', async () => {
    const missing = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        cookie: 'better-auth.session_token=forged-browser-cookie',
      }),
    );
    expect(missing.status).toBe(401);
    const missingBody = (await missing.json()) as { error: { code: number } };
    expect(missingBody.error.code).toBe(-32001);
    expect(verifyApiKeyMock).not.toHaveBeenCalled();

    const malformed = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        authorization: 'Basic dXNlcjpwYXNz',
      }),
    );
    expect(malformed.status).toBe(401);
  });

  it('POST /api/mcp returns 503 when D1 database is unavailable or verification throws', async () => {
    setMockD1(null);
    const noDb = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        authorization: 'Bearer raas_live_token',
      }),
    );
    expect(noDb.status).toBe(503);

    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockRejectedValueOnce(new Error('D1 transient error'));
    const dbErr = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        authorization: 'Bearer raas_live_token',
      }),
    );
    expect(dbErr.status).toBe(503);
    expect(((await dbErr.json()) as { error: { code: number } }).error.code).toBe(-32603);
  });

  it('POST /api/mcp returns 401 when verifyApiKey returns null or owner_id cannot be resolved', async () => {
    verifyApiKeyMock.mockResolvedValueOnce(null);
    const revoked = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        authorization: 'Bearer raas_revoked_key',
      }),
    );
    expect(revoked.status).toBe(401);
    expect(verifyApiKeyMock).toHaveBeenCalledWith(MOCK_DB, 'raas_revoked_key');

    firstMock.mockResolvedValueOnce(null);
    const missingOwner = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
        authorization: 'Bearer raas_orphan_key',
      }),
    );
    expect(missingOwner.status).toBe(401);
  });

  it('POST /api/mcp enforces 64KB payload limit and JSON-RPC 2.0 parse/envelope errors', async () => {
    const declaredOversized = await POST(
      makeMcpPost('{}', {
        authorization: 'Bearer raas_valid',
        'content-length': String(70 * 1024),
      }),
    );
    expect(declaredOversized.status).toBe(413);

    const oversized = await POST(
      makeMcpPost('x'.repeat(65 * 1024), { authorization: 'Bearer raas_valid' }),
    );
    expect(oversized.status).toBe(413);

    const badJson = await POST(
      makeMcpPost('{not-json', { authorization: 'Bearer raas_valid' }),
    );
    expect(badJson.status).toBe(400);
    expect(((await badJson.json()) as { error: { code: number } }).error.code).toBe(-32700);

    const badEnvelope = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '1.0', id: 1, method: 'ping' }), {
        authorization: 'Bearer raas_valid',
      }),
    );
    expect(badEnvelope.status).toBe(400);
    expect(((await badEnvelope.json()) as { error: { code: number } }).error.code).toBe(-32600);
  });

  it('handles initialize, notifications/*, ping, tools/list, and unknown method', async () => {
    const auth = { authorization: 'Bearer raas_valid' };

    const initRes = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }), auth),
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(initJson.result.protocolVersion).toBe('2025-03-26');
    expect(initJson.result.serverInfo.name).toBe('sophia-video-affiliate-mcp');

    const notifRes = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), auth),
    );
    expect(notifRes.status).toBe(202);

    const cancelledNotif = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled' }), auth),
    );
    expect(cancelledNotif.status).toBe(202);

    const pingRes = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 'p1', method: 'ping' }), auth),
    );
    expect(pingRes.status).toBe(200);
    expect(await pingRes.json()).toEqual({ jsonrpc: '2.0', id: 'p1', result: {} });

    const listRes = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }), auth),
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listJson.result.tools).toHaveLength(15);

    const unknownRes = await POST(
      makeMcpPost(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'resources/read' }), auth),
    );
    expect(unknownRes.status).toBe(400);
    expect(((await unknownRes.json()) as { error: { code: number } }).error.code).toBe(-32601);
  });

  it('executes all 13 tools via tools/call scoped to resolved ownerId and rejects invalid tool calls', async () => {
    const auth = { authorization: 'Bearer raas_valid' };

    const calls: Array<{ name: string; arguments: Record<string, unknown> }> = [
      { name: 'sophia_zai_hunt_deals', arguments: { minScore: 60, limit: 2 } },
      {
        name: 'sophia_plan_1long_3short_funnel',
        arguments: { productName: 'HeyGen', productUrl: 'https://heygen.com', locale: 'en' },
      },
      {
        name: 'sophia_score_video_conversion',
        arguments: {
          hookText: 'Stop editing manually — watch this 30s live demo!',
          fullTranscript: 'Live screen demo with pinned comment link and code AVATAR20.',
          durationSec: 30,
          vanityCoupon: 'AVATAR20',
          hasLiveUiProof: true,
        },
      },
      {
        name: 'sophia_export_fcpxml_110',
        arguments: {
          projectId: 'p1',
          title: 'Cut 1',
          videoTracks: [
            {
              id: 'v1',
              name: 'Clip 1',
              sourceUri: 'https://cdn.example.com/clip.mp4',
              startMs: 0,
              durationMs: 3000,
            },
          ],
        },
      },
      {
        name: 'sophia_compute_prime_schedule',
        arguments: { videoLocale: 'en', nowUnixSec: 1_766_500_000, seedKey: 'run-1' },
      },
      {
        name: 'sophia_list_inspiration_workflows',
        arguments: { locale: 'vi' },
      },
      {
        name: 'sophia_zai_reconcile_direct_usd',
        arguments: {
          brandName: 'Pictory',
          network: 'firstpromoter',
          expectedUsd: 900,
          reportedPortalUsd: 850,
          locale: 'en',
        },
      },
      {
        name: 'sophia_ingest_zai_handoff',
        arguments: {
          schemaVersion: 'zai.sophia_handoff.v1',
          brandName: 'Pictory',
          productUrl: 'https://pictory.ai',
          network: 'firstpromoter',
          humanApprovalProof: 'zai-approved-001',
          locale: 'en',
          nowUnixSec: 1_766_500_000,
        },
      },
      {
        name: 'sophia_execute_marketing_campaign',
        arguments: {
          campaignId: 'camp_mcp_route_01',
          dealSlug: 'pictory',
          brandName: 'Pictory',
          productUrl: 'https://pictory.ai/pricing',
          network: 'firstpromoter',
          humanApprovalProof: 'founder-approved-mcp-route-01',
          disclosureText:
            '#ad Affiliate Disclosure: Direct-brand SaaS partner link at zero extra cost to you.',
          verifiedClaims: [
            {
              claim: 'Converts scripts into captioned 1080p clips directly in the browser.',
              evidenceSha256: 'a'.repeat(64),
              sourceUrl: 'https://pictory.ai/features',
            },
          ],
          nowUnixSec: 1_766_500_000,
        },
      },
      {
        name: 'sophia_compile_geo_seo_pack',
        arguments: {
          brandName: 'Pictory',
          dealSlug: 'pictory',
          productUrl: 'https://pictory.ai/pricing',
          network: 'firstpromoter',
          locale: 'en',
          evidenceSha256: 'b'.repeat(64),
        },
      },
      {
        name: 'sophia_pull_marketing_telemetry',
        arguments: {
          campaignId: 'camp_mcp_route_01',
          brandName: 'Pictory',
          network: 'firstpromoter',
          hookVariants: [
            {
              variantId: 'hook_1',
              subId: 'pictory_ab_h1',
              impressions3s: 400,
              retainedAt3s: 210,
              bridgeClicks: 36,
              couponCopies: 20,
              outboundVendorClicks: 18,
              attributedRevenueUsd: 140,
            },
          ],
          expectedUsd: 140,
          reportedPortalUsd: 140,
          locale: 'en',
        },
      },
      {
        name: 'sophia_issue_zai_sovereign_lease',
        arguments: {
          requestedTtlHours: 72,
        },
      },
      {
        name: 'sophia_sync_zai_sovereign_oracle',
        arguments: {
          locale: 'en',
        },
      },
    ];

    for (const [idx, toolCall] of calls.entries()) {
      const res = await POST(
        makeMcpPost(
          JSON.stringify({ jsonrpc: '2.0', id: idx + 10, method: 'tools/call', params: toolCall }),
          auth,
        ),
      );
      expect(res.status).toBe(200);
      const json = (await res.json()) as {
        result: { isError: boolean; structuredContent: { ownerId?: string }; content: Array<{ type: string; text: string }> };
      };
      expect(json.result.isError).toBe(false);
      if (json.result.structuredContent.ownerId !== undefined) {
        expect(json.result.structuredContent.ownerId).toBe('owner_tenant_42');
      }
      expect(json.result.content[0]?.type).toBe('text');
    }

    const unknownTool = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 99,
          method: 'tools/call',
          params: { name: 'nonexistent_tool', arguments: {} },
        }),
        auth,
      ),
    );
    expect(unknownTool.status).toBe(400);
    expect(((await unknownTool.json()) as { error: { code: number } }).error.code).toBe(-32602);

    const overflowTimestamp = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 100,
          method: 'tools/call',
          params: {
            name: 'sophia_compute_prime_schedule',
            arguments: { videoLocale: 'en', nowUnixSec: 1e15, seedKey: 'overflow' },
          },
        }),
        auth,
      ),
    );
    expect(overflowTimestamp.status).toBe(400);
    expect(((await overflowTimestamp.json()) as { error: { code: number } }).error.code).toBe(-32602);
  });

  it('enforces Sovereign tier gate (403) on Sovereign tools and authoredCreativeOverrides for BASIC/PREMIUM callers', async () => {
    const auth = { authorization: 'Bearer raas_valid' };
    getUserTierMock.mockResolvedValue('BASIC');

    const leaseDenied = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 201,
          method: 'tools/call',
          params: { name: 'sophia_issue_zai_sovereign_lease', arguments: { requestedTtlHours: 72 } },
        }),
        auth,
      ),
    );
    expect(leaseDenied.status).toBe(403);
    const leaseBody = (await leaseDenied.json()) as { error: { data: { code: string } } };
    expect(leaseBody.error.data.code).toBe('TIER_UPGRADE_REQUIRED');

    getUserTierMock.mockResolvedValue('PREMIUM');
    const oracleDenied = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 202,
          method: 'tools/call',
          params: { name: 'sophia_sync_zai_sovereign_oracle', arguments: { locale: 'en' } },
        }),
        auth,
      ),
    );
    expect(oracleDenied.status).toBe(403);

    const overrideDenied = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 203,
          method: 'tools/call',
          params: {
            name: 'sophia_execute_marketing_campaign',
            arguments: {
              campaignId: 'camp_override_blocked',
              brandName: 'Pictory',
              productUrl: 'https://pictory.ai/pricing',
              network: 'firstpromoter',
              humanApprovalProof: 'founder-approved-001',
              disclosureText: '#ad Affiliate Disclosure: Direct-brand SaaS partner link.',
              verifiedClaims: [
                {
                  claim: 'Converts scripts into captioned 1080p clips.',
                  evidenceSha256: 'a'.repeat(64),
                  sourceUrl: 'https://pictory.ai/features',
                },
              ],
              authoredCreativeOverrides: {
                hyperframesKineticCopy: { hookBannerText: 'Director Override Banner' },
              },
            },
          },
        }),
        auth,
      ),
    );
    expect(overrideDenied.status).toBe(403);
    const overrideBody = (await overrideDenied.json()) as { error: { data: { code: string } } };
    expect(overrideBody.error.data.code).toBe('TIER_UPGRADE_REQUIRED');
  });

  it('enforces scoped apiKeyInfo.permissions fail-closed and cryptographically verifies presented x-zai-lease headers', async () => {
    verifyApiKeyMock.mockResolvedValueOnce({
      ...VALID_API_KEY_INFO,
      permissions: ['mcp:read'],
    });
    const scopeDenied = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 301,
          method: 'tools/call',
          params: { name: 'sophia_sync_zai_sovereign_oracle', arguments: { locale: 'en' } },
        }),
        { authorization: 'Bearer raas_scoped_read' },
      ),
    );
    expect(scopeDenied.status).toBe(403);
    const scopeBody = (await scopeDenied.json()) as { error: { data: { code: string } } };
    expect(scopeBody.error.data.code).toBe('INSUFFICIENT_KEY_SCOPE');

    // Verify valid Ed25519 lease + replay-proof HMAC passes, and tampered lease fails closed (403)
    const keys = await generateSovereignEd25519KeyPairWebCrypto();
    const g = globalThis as unknown as Record<string, Record<string, unknown>>;
    g.__env = {
      DB: MOCK_DB,
      ZAI_SOVEREIGN_ED25519_PUBLIC_KEY: keys.publicKeySpkiB64Url,
    };

    const nowUnixSec = Math.floor(Date.now() / 1000);
    const sessionHmacKeyB64Url = generateSessionHmacKeyB64Url();
    const leaseToken = await issueEdgeSovereignLeaseToken(
      {
        schema: 'zai.sovereign_lease.v1',
        leaseId: 'lease_route_verify_01',
        issuer: 'sophia-cloud-sovereign-authority',
        ownerId: 'owner_tenant_42',
        keyId: 'kid_01',
        tier: 'MASTER',
        capabilities: ['zai_cli_core', 'sophia_sovereign_oracle'],
        issuedAtUnix: nowUnixSec,
        expiresAtUnix: nowUnixSec + 72 * 3600,
        sessionHmacKeyB64Url,
      },
      keys.privateKeyPkcs8B64Url,
    );

    const bodyStr = JSON.stringify({
      jsonrpc: '2.0',
      id: 302,
      method: 'tools/call',
      params: { name: 'sophia_sync_zai_sovereign_oracle', arguments: { locale: 'en' } },
    });
    const nonce = 'nonce-route-test-0123456789';
    const { hmacHex } = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url,
      timestampHeader: String(nowUnixSec),
      nonceHeader: nonce,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody: bodyStr,
    });

    const validLeaseRes = await POST(
      makeMcpPost(bodyStr, {
        authorization: 'Bearer raas_valid',
        'x-zai-lease': leaseToken,
        'x-zai-timestamp': String(nowUnixSec),
        'x-zai-nonce': nonce,
        'x-zai-request-hmac': hmacHex,
      }),
    );
    expect(validLeaseRes.status).toBe(200);

    const tamperedLeaseRes = await POST(
      makeMcpPost(bodyStr, {
        authorization: 'Bearer raas_valid',
        'x-zai-lease': `${leaseToken.slice(0, -4)}AAAA`,
        'x-zai-timestamp': String(nowUnixSec),
        'x-zai-nonce': 'nonce-route-test-tampered-9999',
        'x-zai-request-hmac': hmacHex,
      }),
    );
    expect(tamperedLeaseRes.status).toBe(403);
  });

  it('rejects tampered Merkle provenanceSeal fail-closed on sophia_execute_marketing_campaign', async () => {
    const auth = { authorization: 'Bearer raas_valid' };
    const tamperedRes = await POST(
      makeMcpPost(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 401,
          method: 'tools/call',
          params: {
            name: 'sophia_execute_marketing_campaign',
            arguments: {
              campaignId: 'camp_seal_tampered_01',
              dealSlug: 'pictory',
              brandName: 'Pictory',
              productUrl: 'https://pictory.ai/pricing',
              network: 'firstpromoter',
              humanApprovalProof: 'approvedBy=alexnguyen; approvedAt=2026-12-24T10:00:00.000Z; ref=r1',
              disclosureText:
                '#ad Affiliate Disclosure: Direct-brand SaaS partner link at zero extra cost to you.',
              verifiedClaims: [
                {
                  claim: 'Converts scripts into captioned 1080p clips directly in the browser.',
                  evidenceSha256: 'a'.repeat(64),
                  sourceUrl: 'https://pictory.ai/features',
                },
              ],
              provenanceSeal: {
                schema: 'zai.provenance_seal.v1',
                campaignId: 'camp_seal_tampered_01',
                programId: 'prog_pictory_01',
                registrableDomain: 'pictory.ai',
                evidenceMerkleRoot: 'f'.repeat(64),
                leafHashes: ['e'.repeat(64)],
                approvalCommitmentSha256: 'd'.repeat(64),
                buildAttestationSha256: null,
                compositeSealSha256: 'c'.repeat(64),
                claimCount: 1,
                settlementModel: 'brand_direct_to_creator',
                sealedAtIso: '2026-12-24T10:00:00.000Z',
              },
            },
          },
        }),
        auth,
      ),
    );
    expect(tamperedRes.status).toBe(400);
    const body = (await tamperedRes.json()) as { error: { message: string } };
    expect(body.error.message).toContain('Merkle provenance seal verification failed');
  });
});
