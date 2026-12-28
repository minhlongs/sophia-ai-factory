import { createHash } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { ApiKeyInfo } from '@/forest/api-keys/d1-store';

const verifyApiKeyMock = vi.fn();
const getUserTierMock = vi.fn();
const getCurrentUserFromHeadersMock = vi.fn();

vi.mock('@/forest/api-keys/d1-store', () => ({
  verifyApiKey: (...args: unknown[]) => verifyApiKeyMock(...args),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => getUserTierMock(...args),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: (...args: unknown[]) => getCurrentUserFromHeadersMock(...args),
}));

import { GET } from '@/app/api/zai/skills/route';
import {
  buildZaiSovereignSkillsManifest,
  computeZaiSkillsManifestSha256,
  ZAI_HARNESS_PROTOCOL_VERSION,
  ZAI_SKILLS_MANIFEST_SCHEMA,
  type ZaiSkillsManifest,
} from '@/tree/mcp-video-agent/zai-skills-manifest';

const prepareMock = vi.fn<(sql: string) => { bind: () => { first: () => Promise<unknown> } }>();
const MOCK_DB = { prepare: prepareMock } as unknown as D1Database;

const TEST_BEARER_KEY = 'sk_sophia_master_test_001';
const VALID_API_KEY_INFO: ApiKeyInfo = {
  id: 'key-row-master-skills-1',
  keyId: 'kid_master_skills_01',
  prefix: 'sk_sophia_...',
  name: 'Master ZAi Skills Sync Key',
  permissions: ['mcp:*'],
  rateLimitPerMin: 2000,
  createdAt: 1_766_000_000,
  expiresAt: null,
  revokedAt: null,
  lastUsedAt: null,
};

function setMockD1(db: D1Database | null): void {
  const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
  if (db) {
    g.__env = { DB: db };
  } else {
    delete g.__env;
  }
}

function makeRequest(headers: Record<string, string> = {}): NextRequest {
  return new NextRequest('https://aff.mekongmind.com/api/zai/skills', {
    method: 'GET',
    headers,
  });
}

describe('GET /api/zai/skills — SHA-256 MASTER skills manifest endpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockResolvedValue(VALID_API_KEY_INFO);
    getUserTierMock.mockResolvedValue('MASTER');
    getCurrentUserFromHeadersMock.mockResolvedValue(null);
    prepareMock.mockImplementation((sql: string) => ({
      bind: () => ({
        first: async () => {
          if (sql.includes('raas_user_api_keys')) {
            return { owner_id: 'user_master_alex' };
          }
          return null;
        },
      }),
    }));
  });

  afterEach(() => {
    setMockD1(null);
  });

  it('returns 401 for unauthenticated requests and invalid bearer keys', async () => {
    const resUnauth = await GET(makeRequest());
    expect(resUnauth.status).toBe(401);
    const bodyUnauth = (await resUnauth.json()) as { error: string };
    expect(bodyUnauth.error).toBe('UNAUTHORIZED');

    verifyApiKeyMock.mockResolvedValueOnce(null);
    const resInvalid = await GET(makeRequest({ authorization: 'Bearer sk_sophia_invalid' }));
    expect(resInvalid.status).toBe(401);
    const bodyInvalid = (await resInvalid.json()) as { error: string };
    expect(bodyInvalid.error).toBe('INVALID_API_KEY');
  });

  it('returns 403 TIER_UPGRADE_REQUIRED for non-MASTER/ENTERPRISE tiers', async () => {
    getUserTierMock.mockResolvedValueOnce('BASIC');
    const resBasic = await GET(makeRequest({ authorization: `Bearer ${TEST_BEARER_KEY}` }));
    expect(resBasic.status).toBe(403);
    const bodyBasic = (await resBasic.json()) as { error: string; tier: string };
    expect(bodyBasic.error).toBe('TIER_UPGRADE_REQUIRED');
    expect(bodyBasic.tier).toBe('BASIC');

    getUserTierMock.mockResolvedValueOnce('PREMIUM');
    const resPremium = await GET(makeRequest({ authorization: `Bearer ${TEST_BEARER_KEY}` }));
    expect(resPremium.status).toBe(403);
    const bodyPremium = (await resPremium.json()) as { error: string; tier: string };
    expect(bodyPremium.error).toBe('TIER_UPGRADE_REQUIRED');
    expect(bodyPremium.tier).toBe('PREMIUM');
  });

  it('returns 200 with deterministic SHA-256 manifest, ETag, and protocol headers for MASTER tier', async () => {
    const res = await GET(makeRequest({ authorization: `Bearer ${TEST_BEARER_KEY}` }));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    expect(res.headers.get('x-zai-protocol-version')).toBe(ZAI_HARNESS_PROTOCOL_VERSION);

    const manifest = (await res.json()) as ZaiSkillsManifest;
    expect(manifest.schema).toBe(ZAI_SKILLS_MANIFEST_SCHEMA);
    expect(manifest.harnessProtocolVersion).toBe(ZAI_HARNESS_PROTOCOL_VERSION);
    expect(manifest.manifestSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(res.headers.get('etag')).toBe(`"${manifest.manifestSha256}"`);

    const expectedPaths = [
      '.claude/agents/zai-director.md',
      '.claude/agents/zai-fixer.md',
      '.claude/agents/zai-kongming.md',
      '.claude/agents/zai-scout.md',
      '.claude/agents/zai-suntzu.md',
      '.claude/commands/zai-advise.md',
      '.claude/commands/zai-atoz.md',
      '.claude/commands/zai-byok.md',
      '.claude/commands/zai-competitor.md',
      '.claude/commands/zai-cook.md',
      '.claude/commands/zai-cro.md',
      '.claude/commands/zai-deals.md',
      '.claude/commands/zai-deep-research.md',
      '.claude/commands/zai-doctor.md',
      '.claude/commands/zai-fix.md',
      '.claude/commands/zai-handoff.md',
      '.claude/commands/zai-hunt.md',
      '.claude/commands/zai-loop.md',
      '.claude/commands/zai-mkt.md',
      '.claude/commands/zai-opc.md',
      '.claude/commands/zai-plan.md',
      '.claude/commands/zai-play.md',
      '.claude/commands/zai-predict.md',
      '.claude/commands/zai-research.md',
      '.claude/commands/zai-review.md',
      '.claude/commands/zai-ship.md',
      '.claude/commands/zai-sowat.md',
      '.claude/commands/zai-suntzu.md',
      '.claude/commands/zai-watzup.md',
      '.claude/hooks/zai-post-tool-telemetry.cjs',
      '.claude/hooks/zai-pre-tool-guard.cjs',
      '.claude/hooks/zai-precompact-and-artifact-gate.cjs',
      '.claude/hooks/zai-prompt-router-and-secret-guard.cjs',
      '.claude/hooks/zai-session-init.cjs',
      '.claude/hooks/zai-subagent-init.cjs',
      '.claude/rules/zai-orchestration-protocol.md',
      '.claude/rules/zai-primary-workflow.md',
      '.claude/rules/zai-review-and-decision-rules.md',
      '.claude/rules/zai-routing-taxonomy.md',
      '.claude/skills/zai-advise/SKILL.md',
      '.claude/skills/zai-atoz/SKILL.md',
      '.claude/skills/zai-competitor/SKILL.md',
      '.claude/skills/zai-cook/SKILL.md',
      '.claude/skills/zai-cro/SKILL.md',
      '.claude/skills/zai-deep-research/SKILL.md',
      '.claude/skills/zai-fix/SKILL.md',
      '.claude/skills/zai-handoff/SKILL.md',
      '.claude/skills/zai-hunt/SKILL.md',
      '.claude/skills/zai-loop/SKILL.md',
      '.claude/skills/zai-opc/SKILL.md',
      '.claude/skills/zai-plan/SKILL.md',
      '.claude/skills/zai-play/SKILL.md',
      '.claude/skills/zai-predict/SKILL.md',
      '.claude/skills/zai-research/SKILL.md',
      '.claude/skills/zai-review/SKILL.md',
      '.claude/skills/zai-ship/SKILL.md',
      '.claude/skills/zai-sowat/SKILL.md',
      '.claude/skills/zai-watzup/SKILL.md',
      '.claude/workflows/zai-deep-research.js',
    ];
    expect(manifest.entries.map((e) => e.relativePath)).toEqual(expectedPaths);

    for (const entry of manifest.entries) {
      const actualSha = createHash('sha256').update(entry.content, 'utf8').digest('hex');
      expect(entry.sha256).toBe(actualSha);
      expect(entry.byteLength).toBe(Buffer.byteLength(entry.content, 'utf8'));
    }

    expect(computeZaiSkillsManifestSha256(manifest.entries, manifest.harnessProtocolVersion)).toBe(
      manifest.manifestSha256,
    );

    const atozSkill = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-atoz/SKILL.md');
    const atozCommand = manifest.entries.find((e) => e.relativePath === '.claude/commands/zai-atoz.md');
    const planSkill = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-plan/SKILL.md');
    const reviewSkill = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-review/SKILL.md');
    expect(atozSkill?.content).toContain('zai-advise');
    expect(atozSkill?.content).toContain('zai_local_wait_exit7_approval');
    expect(atozSkill?.content).toContain('Exit-7');
    expect(atozCommand?.content).toContain('zai-advise');
    expect(atozCommand?.content).toContain('zai_local_wait_exit7_approval');
    expect(atozCommand?.content).toContain('Exit-7');
    expect(planSkill?.content).toContain('zai_local_capture_ui_proof');
    expect(reviewSkill?.content).toContain('zai_local_record_visual_verdict');
  });

  it('allows ENTERPRISE tier via active Better Auth session fallback', async () => {
    getCurrentUserFromHeadersMock.mockResolvedValueOnce({ id: 'user_enterprise_1', email: 'ops@example.com' });
    getUserTierMock.mockResolvedValueOnce('ENTERPRISE');

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(res.headers.get('x-zai-protocol-version')).toBe(ZAI_HARNESS_PROTOCOL_VERSION);
  });

  it('returns 304 Not Modified on matching If-None-Match ETag (quoted, weak, or unquoted)', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const expectedEtag = `"${manifest.manifestSha256}"`;

    for (const ifNoneMatch of [
      expectedEtag,
      `W/${expectedEtag}`,
      manifest.manifestSha256,
      `"other-tag", ${expectedEtag}`,
    ]) {
      const res = await GET(
        makeRequest({
          authorization: `Bearer ${TEST_BEARER_KEY}`,
          'if-none-match': ifNoneMatch,
        }),
      );
      expect(res.status).toBe(304);
      expect(res.headers.get('etag')).toBe(expectedEtag);
      expect(res.headers.get('x-zai-protocol-version')).toBe(ZAI_HARNESS_PROTOCOL_VERSION);
      expect(await res.text()).toBe('');
    }

    const resMiss = await GET(
      makeRequest({
        authorization: `Bearer ${TEST_BEARER_KEY}`,
        'if-none-match': '"0000000000000000000000000000000000000000000000000000000000000000"',
      }),
    );
    expect(resMiss.status).toBe(200);
  });
});
