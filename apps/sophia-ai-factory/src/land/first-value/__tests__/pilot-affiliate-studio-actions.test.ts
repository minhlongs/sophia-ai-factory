import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  handleSaveAffiliateOffer,
  handleArchiveAffiliateOffer,
  handleGenerateAffiliateCampaign,
  handleEditAffiliateCampaign,
  handleApproveAffiliateCampaign,
  handleExportAffiliateCampaign,
} from '../pilot-affiliate-studio-actions';
import { ProviderInvalidKeyError, ProviderQuotaExceededError } from '@/seed/services/errors';
import { InvalidScriptStructureError } from '@/seed/ai/script-generator';
import { PILOT_POLICY_VERSION } from '@/seed/pilot/pilot-access-policy';
import {
  buildSimulatedAffiliateCampaignPack,
  type AffiliateCampaignPack,
} from '@/seed/ai/affiliate-campaign-prompt';

const mockInsertOffer = vi.fn();
const mockArchiveOffer = vi.fn();
const mockGetOfferById = vi.fn();
const mockFindCampaignByIdem = vi.fn();
const mockInsertCampaign = vi.fn();
const mockGetCampaignById = vi.fn();
const mockUpdateCampaignPack = vi.fn();
const mockApproveCampaign = vi.fn();

vi.mock('@/tree/first-value/pilot-affiliate-studio-repo', () => ({
  insertPilotAffiliateOffer: (...args: unknown[]) => mockInsertOffer(...args),
  archivePilotAffiliateOffer: (...args: unknown[]) => mockArchiveOffer(...args),
  getPilotAffiliateOfferById: (...args: unknown[]) => mockGetOfferById(...args),
  findPilotCampaignByIdempotency: (...args: unknown[]) => mockFindCampaignByIdem(...args),
  insertPilotAffiliateCampaign: (...args: unknown[]) => mockInsertCampaign(...args),
  getPilotAffiliateCampaignById: (...args: unknown[]) => mockGetCampaignById(...args),
  updatePilotAffiliateCampaignPack: (...args: unknown[]) => mockUpdateCampaignPack(...args),
  approvePilotAffiliateCampaign: (...args: unknown[]) => mockApproveCampaign(...args),
  sha256Hex: vi.fn(async (s: string) => `hash_${s.length}`),
}));

const mockGetPilotConsent = vi.fn();
const mockGetPilotQuotaStatus = vi.fn();
const mockReservePilotSlot = vi.fn();
const mockReleasePilotSlot = vi.fn();
const mockClearPilotLock = vi.fn();

vi.mock('@/tree/first-value/pilot-state-repo', () => ({
  getPilotConsent: (...args: unknown[]) => mockGetPilotConsent(...args),
  getPilotQuotaStatus: (...args: unknown[]) => mockGetPilotQuotaStatus(...args),
  reservePilotGenerationSlot: (...args: unknown[]) => mockReservePilotSlot(...args),
  releasePilotGenerationSlot: (...args: unknown[]) => mockReleasePilotSlot(...args),
  clearPilotInFlightLock: (...args: unknown[]) => mockClearPilotLock(...args),
}));

const mockSafeRecordPilotEvent = vi.fn();
vi.mock('../first-value-pilot-actions', () => ({
  safeRecordPilotEvent: (...args: unknown[]) => mockSafeRecordPilotEvent(...args),
}));

const d1 = {} as D1Database;
const user = { id: 'u-1', email: 'u1@example.com' };

const sampleOffer = {
  id: 'poff_1',
  orgId: 'org-1',
  userId: 'u-1',
  vertical: 'saas' as const,
  productName: 'Acme SaaS',
  officialWebsiteUrl: 'https://acme.example.com',
  referralUrl: 'https://acme.example.com/?ref=sophia',
  commissionTerms: '30% recurring',
  targetAudience: 'Founders',
  targetMarket: 'US',
  productInfoSource: 'Official docs',
  createdAtIso: '2026-12-01T00:00:00Z',
};

const samplePack: AffiliateCampaignPack = buildSimulatedAffiliateCampaignPack(
  {
    vertical: sampleOffer.vertical,
    productName: sampleOffer.productName,
    officialWebsiteUrl: sampleOffer.officialWebsiteUrl,
    referralUrl: sampleOffer.referralUrl,
    commissionTerms: sampleOffer.commissionTerms,
    targetAudience: sampleOffer.targetAudience,
    targetMarket: sampleOffer.targetMarket,
    productInfoSource: sampleOffer.productInfoSource,
  },
  30,
  'en',
);

const liveEnv = {
  PILOT_LIVE_INFERENCE_ENABLED: 'true',
  PILOT_FINANCING_MODE: 'CUSTOMER_BYOK',
  PILOT_MAX_GENERATIONS: '10',
  PILOT_MAX_ESTIMATED_SPEND_USD: '5',
  PILOT_ESTIMATED_COST_PER_ATTEMPT_USD: '0.1',
  PILOT_MODEL_ID: 'openai/gpt-4o-mini',
};

describe('pilot-affiliate-studio-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSafeRecordPilotEvent.mockResolvedValue(undefined);
    mockReleasePilotSlot.mockResolvedValue(undefined);
    mockClearPilotLock.mockResolvedValue(undefined);
    mockGetPilotQuotaStatus.mockResolvedValue({ used: 1, limit: 10 });
  });

  it('blocks crypto offers for VN, SG, and GLOBAL markets and saves allowed offers', async () => {
    const basePayload = {
      action: 'save_affiliate_offer' as const,
      orgId: 'org-1',
      vertical: 'crypto' as const,
      productName: 'CoinX',
      officialWebsiteUrl: 'https://coinx.example.com',
      referralUrl: 'https://coinx.example.com/?ref=1',
      commissionTerms: '20%',
      targetAudience: 'Traders',
      targetMarket: 'VN',
      productInfoSource: 'Docs',
    };

    const resVn = await handleSaveAffiliateOffer(d1, user, basePayload, { nowMs: () => 1000 });
    expect(resVn.status).toBe(422);

    const resSg = await handleSaveAffiliateOffer(d1, user, { ...basePayload, targetMarket: 'SG' }, {});
    expect(resSg.status).toBe(422);

    const resGlobal = await handleSaveAffiliateOffer(d1, user, { ...basePayload, targetMarket: 'GLOBAL' }, {});
    expect(resGlobal.status).toBe(422);

    mockInsertOffer.mockResolvedValueOnce(sampleOffer);
    const resOk = await handleSaveAffiliateOffer(
      d1,
      user,
      { ...basePayload, vertical: 'saas', targetMarket: 'US' },
      { nowMs: () => 1000 },
    );
    expect(resOk.status).toBe(201);
  });

  it('archives offer (404 and 200)', async () => {
    mockArchiveOffer.mockResolvedValueOnce(false);
    const res404 = await handleArchiveAffiliateOffer(
      d1,
      user,
      { action: 'archive_affiliate_offer', orgId: 'org-1', offerId: 'poff_1' },
      {},
    );
    expect(res404.status).toBe(404);

    mockArchiveOffer.mockResolvedValueOnce(true);
    const res200 = await handleArchiveAffiliateOffer(
      d1,
      user,
      { action: 'archive_affiliate_offer', orgId: 'org-1', offerId: 'poff_1' },
      { nowMs: () => 1000 },
    );
    expect(res200.status).toBe(200);
  });

  it('handles simulated affiliate campaign generation (blocked when live enabled, created, conflict)', async () => {
    mockGetOfferById.mockResolvedValue(sampleOffer);
    const simPayload = {
      action: 'generate_affiliate_campaign' as const,
      orgId: 'org-1',
      offerId: 'poff_1',
      durationSec: 30 as const,
      locale: 'en' as const,
      provenance: 'fixture_simulated' as const,
      idempotencyKey: 'idem-key-12345678',
    };

    const resBlocked = await handleGenerateAffiliateCampaign(d1, user, simPayload, null, {
      env: liveEnv,
    });
    expect(resBlocked.status).toBe(403);

    mockInsertCampaign.mockResolvedValueOnce({ outcome: 'created', record: { id: 'pcmp_1' } });
    const resCreated = await handleGenerateAffiliateCampaign(d1, user, simPayload, null, {
      env: { PILOT_LIVE_INFERENCE_ENABLED: 'false' },
      nowMs: () => 1000,
    });
    expect(resCreated.status).toBe(201);

    mockInsertCampaign.mockResolvedValueOnce({ outcome: 'conflict' });
    const resConflict = await handleGenerateAffiliateCampaign(d1, user, simPayload, null, {
      env: { PILOT_LIVE_INFERENCE_ENABLED: 'false' },
    });
    expect(resConflict.status).toBe(409);
  });

  it('validates live auth gates, idempotency replay/conflict, quota limits, and provider failures', async () => {
    const livePayload = {
      action: 'generate_affiliate_campaign' as const,
      orgId: 'org-1',
      offerId: 'poff_1',
      durationSec: 30 as const,
      locale: 'en' as const,
      provenance: 'live_provider' as const,
      idempotencyKey: 'idem-live-12345678',
    };

    // Missing idempotency key
    const resBadIdem = await handleGenerateAffiliateCampaign(
      d1,
      user,
      { ...livePayload, idempotencyKey: '' },
      null,
      {},
    );
    expect(resBadIdem.status).toBe(400);

    // Offer not found
    mockGetOfferById.mockResolvedValueOnce(null);
    const resNoOffer = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {});
    expect(resNoOffer.status).toBe(404);

    mockGetOfferById.mockResolvedValue(sampleOffer);

    // Live disabled
    const resLiveOff = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      env: { PILOT_LIVE_INFERENCE_ENABLED: 'false' },
    });
    expect(resLiveOff.status).toBe(403);

    // Cost controls unconfigured
    const resNoCost = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      env: { PILOT_LIVE_INFERENCE_ENABLED: 'true', PILOT_MAX_GENERATIONS: '0' },
    });
    expect(resNoCost.status).toBe(503);

    // Financing mode not CUSTOMER_BYOK
    const resWrongFinance = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      env: { ...liveEnv, PILOT_FINANCING_MODE: 'PLATFORM_SPONSORED' },
    });
    expect(resWrongFinance.status).toBe(403);

    // Consent missing
    mockGetPilotConsent.mockResolvedValueOnce(null);
    const resNoConsent = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      env: liveEnv,
    });
    expect(resNoConsent.status).toBe(403);

    // BYOK missing
    mockGetPilotConsent.mockResolvedValue({ policyVersion: PILOT_POLICY_VERSION });
    const resNoKey = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      env: liveEnv,
      lookupOpenRouterByokKey: async () => null,
    });
    expect(resNoKey.status).toBe(422);

    const validDeps = {
      env: liveEnv,
      lookupOpenRouterByokKey: async () => 'sk-or-v1-valid-key-1234567890',
      generateLiveAffiliateCampaign: vi.fn().mockResolvedValue(samplePack),
      nowMs: () => 2000,
    };

    // Existing idempotency conflict & replay
    mockFindCampaignByIdem.mockResolvedValueOnce({ id: 'pcmp_old', payloadHash: 'different' });
    const resIdemConflict = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, validDeps);
    expect(resIdemConflict.status).toBe(409);

    const expectedHash = `hash_${JSON.stringify({
      offerId: sampleOffer.id,
      referralUrl: sampleOffer.referralUrl,
      durationSec: 30,
      locale: 'en',
      contentLanguage: 'en',
      provenance: 'live_provider',
    }).length}`;
    mockFindCampaignByIdem.mockResolvedValueOnce({ id: 'pcmp_old', payloadHash: expectedHash });
    const resIdemReplay = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, validDeps);
    expect(resIdemReplay.status).toBe(200);

    mockFindCampaignByIdem.mockResolvedValueOnce(null);
    mockReservePilotSlot.mockResolvedValueOnce({ outcome: 'quota_exceeded', quota: { used: 10 } });
    const resQuota = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, validDeps);
    expect(resQuota.status).toBe(429);

    // Provider invalid key (pre-charge refund)
    mockFindCampaignByIdem.mockResolvedValue(null);
    mockReservePilotSlot.mockResolvedValue({ outcome: 'reserved', lockUntilMs: 9999, quota: { used: 1 } });
    const resInvalidKey = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      ...validDeps,
      generateLiveAffiliateCampaign: async () => {
        throw new ProviderInvalidKeyError('openrouter', 'bad key');
      },
    });
    expect(resInvalidKey.status).toBe(422);
    expect(mockReleasePilotSlot).toHaveBeenCalled();

    // Provider quota exceeded
    const resProviderQuota = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      ...validDeps,
      generateLiveAffiliateCampaign: async () => {
        throw new ProviderQuotaExceededError('openrouter', 'no credits');
      },
    });
    expect(resProviderQuota.status).toBe(502);

    // Invalid script structure
    const resBadPack = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      ...validDeps,
      generateLiveAffiliateCampaign: async () => {
        throw new InvalidScriptStructureError('missing hook');
      },
    });
    expect(resBadPack.status).toBe(502);
    expect(mockClearPilotLock).toHaveBeenCalled();

    // Generic non-Error provider failure
    const resGenericFail = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, {
      ...validDeps,
      generateLiveAffiliateCampaign: async () => {
        throw 'string error';
      },
    });
    expect(resGenericFail.status).toBe(502);

    // Insert conflict on live path
    mockInsertCampaign.mockResolvedValueOnce({ outcome: 'conflict' });
    const resLiveConflict = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, validDeps);
    expect(resLiveConflict.status).toBe(409);

    // Happy path created
    mockInsertCampaign.mockResolvedValueOnce({ outcome: 'created', record: { id: 'pcmp_new' } });
    const resSuccess = await handleGenerateAffiliateCampaign(d1, user, livePayload, null, validDeps);
    expect(resSuccess.status).toBe(201);
  });

  it('handles edit, approve, and export campaign flows including error branches', async () => {
    const campaign = {
      id: 'pcmp_1',
      orgId: 'org-1',
      offerId: 'poff_1',
      version: 1,
      vertical: 'saas' as const,
      campaignName: 'Acme Campaign',
      referralUrl: sampleOffer.referralUrl,
      targetMarket: 'US',
      provenance: 'live_provider' as const,
      provenanceLabel: 'Live AI',
      reviewState: 'approved' as const,
      pack: samplePack,
    };

    // Edit error branches
    const mutablePack = {
      ...samplePack,
      contentAngles: [...samplePack.contentAngles],
      shortFormScript: {
        ...samplePack.shortFormScript,
        scenes: [...samplePack.shortFormScript.scenes],
      },
    };
    const editPayload = {
      action: 'edit_affiliate_campaign' as const,
      orgId: 'org-1',
      campaignId: 'pcmp_1',
      expectedVersion: 1,
      locale: 'en' as const,
      pack: mutablePack,
      idempotencyKey: 'edit-idem-12345678',
    };
    expect((await handleEditAffiliateCampaign(d1, user, { ...editPayload, idempotencyKey: '' }, null, {})).status).toBe(400);
    mockGetCampaignById.mockResolvedValueOnce(null);
    expect((await handleEditAffiliateCampaign(d1, user, editPayload, null, {})).status).toBe(404);

    mockGetCampaignById.mockResolvedValue(campaign);
    mockGetOfferById.mockResolvedValue(sampleOffer);

    expect(
      (await handleEditAffiliateCampaign(d1, user, { ...editPayload, pack: { ...mutablePack, campaignTitle: '', hook: '' } }, null, {})).status,
    ).toBe(400);

    mockUpdateCampaignPack.mockResolvedValueOnce({ outcome: 'not_found' });
    expect((await handleEditAffiliateCampaign(d1, user, editPayload, null, {})).status).toBe(404);
    mockUpdateCampaignPack.mockResolvedValueOnce({ outcome: 'stale_version', currentVersion: 2 });
    expect((await handleEditAffiliateCampaign(d1, user, editPayload, null, {})).status).toBe(409);
    mockUpdateCampaignPack.mockResolvedValueOnce({ outcome: 'already_finalized', record: campaign });
    expect((await handleEditAffiliateCampaign(d1, user, editPayload, null, {})).status).toBe(409);

    mockUpdateCampaignPack.mockResolvedValueOnce({ outcome: 'updated', record: { ...campaign, version: 2 } });
    const editRes = await handleEditAffiliateCampaign(d1, user, editPayload, null, { nowMs: () => 3000 });
    expect(editRes.status).toBe(200);

    // Approve error & happy branches
    const approvePayload = {
      action: 'approve_affiliate_campaign' as const,
      orgId: 'org-1',
      campaignId: 'pcmp_1',
      expectedVersion: 1,
      explicitUserAction: true as const,
      idempotencyKey: 'approve-idem-12345678',
    };
    expect((await handleApproveAffiliateCampaign(d1, user, { ...approvePayload, idempotencyKey: '' }, null, {})).status).toBe(400);
    mockApproveCampaign.mockResolvedValueOnce({ outcome: 'not_found' });
    expect((await handleApproveAffiliateCampaign(d1, user, approvePayload, null, {})).status).toBe(404);
    mockApproveCampaign.mockResolvedValueOnce({ outcome: 'stale_version', currentVersion: 2 });
    expect((await handleApproveAffiliateCampaign(d1, user, approvePayload, null, {})).status).toBe(409);
    mockApproveCampaign.mockResolvedValueOnce({ outcome: 'already_finalized', record: campaign });
    expect((await handleApproveAffiliateCampaign(d1, user, approvePayload, null, {})).status).toBe(409);
    mockApproveCampaign.mockResolvedValueOnce({ outcome: 'approved', record: campaign });
    expect((await handleApproveAffiliateCampaign(d1, user, approvePayload, null, { nowMs: () => 3000 })).status).toBe(200);

    // Export error & happy branches
    const exportPayload = {
      action: 'export_affiliate_campaign' as const,
      orgId: 'org-1',
      campaignId: 'pcmp_1',
      format: 'markdown' as const,
      idempotencyKey: 'export-idem-12345678',
    };
    expect((await handleExportAffiliateCampaign(d1, user, { ...exportPayload, idempotencyKey: '' }, null, {})).status).toBe(400);
    mockGetCampaignById.mockResolvedValueOnce(null);
    expect((await handleExportAffiliateCampaign(d1, user, exportPayload, null, {})).status).toBe(404);
    mockGetCampaignById.mockResolvedValueOnce({ ...campaign, reviewState: 'draft' });
    expect((await handleExportAffiliateCampaign(d1, user, exportPayload, null, {})).status).toBe(409);

    mockGetCampaignById.mockResolvedValue(campaign);
    expect((await handleExportAffiliateCampaign(d1, user, exportPayload, null, { nowMs: () => 3000 })).status).toBe(200);

    mockGetOfferById.mockResolvedValueOnce(null);
    expect(
      (await handleExportAffiliateCampaign(d1, user, { ...exportPayload, format: 'json' }, null, { nowMs: () => 3000 })).status,
    ).toBe(200);
  });
});
