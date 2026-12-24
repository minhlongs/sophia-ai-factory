/**
 * Unit tests for `verifyPublishReady` — SEO title generation (avoiding `[Alt]` placeholder)
 * and YouTube caption assembly with direct affiliate link + KOL Toolkit Hub link.
 *
 * @module tree/affiliate/execution/__tests__/publish-verify.test
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockGetKillState: vi.fn(async () => ({ active: false, known: true })),
  mockLookupUserApiKey: vi.fn(async () => ({ status: 'NOT_CONFIGURED' as const })),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.mockGetKillState,
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.mockLookupUserApiKey,
}));

import { createSchemaBoundD1 } from '@/__tests__/integration/d1-schema-boundary';
import {
  createCampaignApproval,
  markApprovalExecuted,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import type { CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import {
  beginExecutionRun,
  getExecutionRun,
  recordVerifiedArtifact,
  transitionRun,
  verifyPublishReady,
} from '../index';

const basePayload: CampaignApprovalPayload = {
  scriptBody: 'Deep-dive breakdown of Acme SaaS automation workflows.',
  affiliateTargetUrl: 'https://aff.mekongmind.com/api/track/lnk_acme_01',
  jurisdiction: 'US',
  disclosureText: '#ad — Affiliate partner link.',
  maxRenderCostCents: 250,
  targetAccount: 'ch_yt_1',
};

describe('verifyPublishReady SEO title & KOL Toolkit Hub caption', () => {
  let db: D1Database;
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockGetKillState.mockResolvedValue({ active: false, known: true });
    db = createSchemaBoundD1().d1 as unknown as D1Database;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  async function seedRun(opts?: {
    campaignId?: string;
    productName?: string;
    alternativeName?: string;
    personaId?: string;
    personaSlug?: string;
  }) {
    const campaignId = opts?.campaignId ?? 'camp_seo_01';
    await db
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, user_id, provider, external_account_id, access_token, status, created_at, updated_at)
         VALUES ('ch_yt_1', 'ws_1', 'ceo_1', 'youtube', 'UC_owner_1', 'enc_token_1', 'active', 1000, 1000)`,
      )
      .run();

    if (opts?.personaId && opts?.personaSlug) {
      await db
        .prepare(
          `INSERT INTO persona_profiles (id, tenant_id, slug, display_name, niche, production_mode)
           VALUES (?, 'ws_1', ?, 'Sophia KOL', 'saas_global', 1)`,
        )
        .bind(opts.personaId, opts.personaSlug)
        .run();
    }

    const dispatch = {
      userId: 'ceo_1',
      offerId: 'offer_1',
      niche: 'saas_global' as const,
      blueprintId: 'bp_1',
      productName: opts?.productName ?? 'Acme SaaS',
      productUrl: 'https://acme.example/signup',
      ...(opts?.personaId ? { personaId: opts.personaId } : {}),
      ...(opts?.alternativeName !== undefined ? { alternativeName: opts.alternativeName } : {}),
    };

    const created = await createCampaignApproval(db, {
      tenantId: 'ws_1',
      campaignId,
      niche: 'saas_global',
      jurisdiction: 'US',
      payload: basePayload,
      dispatch,
      status: 'approved',
      approvedBy: 'ceo_1',
    });
    if (!created.ok) throw new Error(created.error.message);
    await markApprovalExecuted(db, 'ws_1', created.value.id);

    const begun = await beginExecutionRun(db, {
      tenantId: 'ws_1',
      campaignId,
      offerId: 'offer_1',
      approvalId: created.value.id,
      idempotencyKey: `ws_1:${campaignId}`,
      reservedCostCents: 250,
    });
    if (!begun.ok) throw new Error(begun.error);
    await transitionRun(db, 'ws_1', begun.value.id, 'approval_pending', 'render_queued', {});
    const recorded = await recordVerifiedArtifact(db, 'ws_1', begun.value.id, {
      id: `art_${begun.value.id}`,
      storageKey: `tenants/ws_1/videos/${begun.value.id}/final.mp4`,
      mediaType: 'video/mp4',
      byteSize: 4096,
      checksumSha256: 'b'.repeat(64),
      isFixture: false,
      verifiedAtMs: Date.now(),
      durationSec: 30,
    });
    if (!recorded.ok) throw new Error(recorded.error);
    const run = await getExecutionRun(db, 'ws_1', begun.value.id);
    if (!run) throw new Error('Run missing');
    return run;
  }

  it('produces an SEO title without [Alt] and injects affiliateTargetUrl + KOL Toolkit Hub link into caption', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com/';
    const run = await seedRun({
      campaignId: 'camp_kol 01',
      productName: 'Acme SaaS',
      personaId: 'persona_1',
      personaSlug: 'sophia-saas-lab',
    });

    const res = await verifyPublishReady({ db, tenantId: 'ws_1', run });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.title).toBe('Honest Acme SaaS Review');
    expect(res.title).not.toContain('[Alt]');
    expect(res.caption).toContain(basePayload.scriptBody);
    expect(res.caption).toContain(basePayload.affiliateTargetUrl);
    expect(res.caption).toContain('https://aff.mekongmind.com/c/sophia-saas-lab?src=camp_kol%2001');
    expect(res.caption).toContain(basePayload.disclosureText);
  });

  it('uses comparison SEO template when a real alternativeName is present and never leaks literal [Alt]', async () => {
    const runWithAlt = await seedRun({
      campaignId: 'camp_alt_01',
      productName: 'Acme SaaS',
      alternativeName: 'RivalCRM',
    });
    const resWithAlt = await verifyPublishReady({ db, tenantId: 'ws_1', run: runWithAlt });
    expect(resWithAlt.ok).toBe(true);
    if (resWithAlt.ok) {
      expect(resWithAlt.title).toBe('Acme SaaS vs RivalCRM 2026');
      expect(resWithAlt.title).not.toContain('[Alt]');
    }
  });

  it('falls back safely to campaignId when productName is empty and omits KOL Hub link when persona is absent', async () => {
    const run = await seedRun({
      campaignId: 'camp_empty_product',
      productName: '   ',
    });
    const res = await verifyPublishReady({ db, tenantId: 'ws_1', run });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.title).toBe('camp_empty_product');
    expect(res.title).not.toContain('[Product]');
    expect(res.title).not.toContain('[Alt]');
    expect(res.caption).toContain(basePayload.affiliateTargetUrl);
    expect(res.caption).not.toContain('/c/');
  });

  it('allows Zero-Bandwidth Node 7 publish via BYOK social_relay when no YouTube OAuth channel exists', async () => {
    const run = await seedRun({ campaignId: 'camp_relay_only', productName: 'RelaySaaS' });
    await db.prepare(`DELETE FROM publishing_channels WHERE tenant_id = 'ws_1'`).run();
    mocks.mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({
        provider: 'custom_webhook',
        apiKey: '',
        webhookUrl: 'https://n8n.customer.com/webhook/publish',
      }),
    } as never);

    const res = await verifyPublishReady({ db, tenantId: 'ws_1', run });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.channelId).toBe('byok_social_relay');
    expect(res.deliveryMode).toBe('social_relay');
  });
});
