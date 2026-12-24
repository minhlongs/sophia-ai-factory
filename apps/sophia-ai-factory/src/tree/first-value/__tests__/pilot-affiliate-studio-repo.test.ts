// @vitest-environment node
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import type { AffiliateCampaignPack } from '@/seed/ai/affiliate-campaign-prompt';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite-d1';
import {
  AmbiguousLegacyCommissionOwnershipError,
  approvePilotAffiliateCampaign,
  archivePilotAffiliateOffer,
  getPartnerPerformanceEntryByRef,
  getPilotAffiliateCampaignById,
  getPilotAffiliateOfferById,
  insertPilotAffiliateCampaign,
  insertPilotAffiliateOffer,
  listPilotAffiliateCampaigns,
  listPilotAffiliateOffers,
  recordPartnerPerformanceReport,
  sha256Hex,
  updatePilotAffiliateCampaignPack,
} from '../pilot-affiliate-studio-repo';
import { mapCampaignRow, mapPerfRow, type CampaignDbRow, type PerfDbRow } from '../pilot-affiliate-studio-types';

const SAMPLE_PACK: AffiliateCampaignPack = {
  campaignTitle: 'AI CRM Launch Pack',
  vertical: 'saas',
  targetMarket: 'US',
  referralUrl: 'https://partner.example.com/ref/pilot',
  hooks: ['Hook 1', 'Hook 2', 'Hook 3'],
  scriptOutline: {
    opening: 'Opening line',
    valueProposition: 'Value prop',
    proofPoints: ['Proof 1'],
    cta: 'Try it now',
  },
  shortVideoPrompts: ['Prompt 1'],
  distributionChecklist: ['Step 1'],
  complianceDisclosure: 'Affiliate link disclosure',
} as unknown as AffiliateCampaignPack;

async function createStudioDb(): Promise<{ d1: D1Database; cleanup: () => void }> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-studio-repo-'));
  const d1 = new NodeSqliteD1Database(path.join(tmpDir, 'studio.sqlite')) as unknown as D1Database;
  await d1.exec(`
    CREATE TABLE pilot_affiliate_offers (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      vertical TEXT NOT NULL,
      product_name TEXT NOT NULL,
      official_website_url TEXT NOT NULL,
      referral_url TEXT NOT NULL,
      commission_terms TEXT NOT NULL,
      target_audience TEXT NOT NULL,
      target_market TEXT NOT NULL,
      product_info_source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at_iso TEXT NOT NULL,
      updated_at_iso TEXT NOT NULL
    );
    CREATE TABLE pilot_affiliate_campaigns (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      offer_id TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      vertical TEXT NOT NULL,
      campaign_name TEXT NOT NULL,
      referral_url TEXT NOT NULL,
      target_market TEXT NOT NULL,
      provenance TEXT NOT NULL,
      provenance_label TEXT NOT NULL,
      review_state TEXT NOT NULL DEFAULT 'pending_review',
      version INTEGER NOT NULL DEFAULT 1,
      campaign_pack_json TEXT NOT NULL,
      estimated_ai_cost_microusd INTEGER NOT NULL DEFAULT 0,
      approved_at_iso TEXT,
      approved_by_user_id TEXT,
      rejected_at_iso TEXT,
      rejection_reason TEXT,
      created_at_iso TEXT NOT NULL,
      updated_at_iso TEXT NOT NULL,
      UNIQUE (org_id, user_id, idempotency_key)
    );
    CREATE TABLE pilot_affiliate_performance_entries (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      offer_id TEXT NOT NULL,
      report_source TEXT NOT NULL,
      report_period TEXT NOT NULL,
      external_ref_id TEXT NOT NULL,
      clicks_count INTEGER,
      signups_count INTEGER NOT NULL DEFAULT 0,
      qualified_conversions INTEGER NOT NULL DEFAULT 0,
      pending_commission_cents INTEGER NOT NULL DEFAULT 0,
      confirmed_commission_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      notes TEXT,
      created_at_iso TEXT NOT NULL,
      updated_at_iso TEXT NOT NULL,
      UNIQUE (org_id, user_id, external_ref_id)
    );
    CREATE TABLE workspace_external_commissions (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      campaign_id TEXT,
      network TEXT NOT NULL,
      niche TEXT NOT NULL,
      external_tx_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL,
      gross_amount_cents INTEGER NOT NULL DEFAULT 0,
      commission_cents INTEGER NOT NULL DEFAULT 0,
      platform_fee_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      raw_payload TEXT,
      occurred_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE (tenant_id, network, external_tx_id, status)
    );
  `);
  return {
    d1,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

describe('pilot-affiliate-studio-repo', () => {
  it('computes deterministic sha256Hex, formats error, and maps performance defaults', async () => {
    const h1 = await sha256Hex('pilot-payload');
    const h2 = await sha256Hex('pilot-payload');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);

    const err = new AmbiguousLegacyCommissionOwnershipError('org_1', 'ref_99');
    expect(err.code).toBe('AMBIGUOUS_LEGACY_COMMISSION_OWNERSHIP');
    expect(err.orgId).toBe('org_1');
    expect(err.externalRefId).toBe('ref_99');

    const mapped = mapPerfRow({
      id: 'p1',
      org_id: 'org_1',
      user_id: 'u_1',
      campaign_id: 'c_1',
      offer_id: 'o_1',
      report_source: 'partner_csv',
      report_period: '2026-12',
      external_ref_id: 'ref_1',
      clicks_count: null,
      signups_count: undefined as unknown as number,
      qualified_conversions: undefined as unknown as number,
      pending_commission_cents: undefined as unknown as number,
      confirmed_commission_cents: undefined as unknown as number,
      currency: '',
      notes: null,
      created_at_iso: '2026-12-01T00:00:00.000Z',
      updated_at_iso: '2026-12-01T00:00:00.000Z',
    } as PerfDbRow);
    expect(mapped.clicksCount).toBeNull();
    expect(mapped.signupsCount).toBe(0);
    expect(mapped.qualifiedConversions).toBe(0);
    expect(mapped.pendingCommissionCents).toBe(0);
    expect(mapped.confirmedCommissionCents).toBe(0);
    expect(mapped.currency).toBe('USD');

    const mappedCamp = mapCampaignRow({
      id: 'c_1',
      org_id: 'org_1',
      user_id: 'u_1',
      offer_id: 'o_1',
      idempotency_key: 'k_1',
      payload_hash: 'h_1',
      vertical: 'saas',
      campaign_name: 'Camp',
      referral_url: 'https://partner.example.com',
      target_market: 'US',
      provenance: 'live_provider',
      provenance_label: 'Live',
      review_state: 'pending_review',
      version: 1,
      campaign_pack_json: JSON.stringify(SAMPLE_PACK),
      estimated_ai_cost_microusd: undefined as unknown as number,
      approved_at_iso: null,
      approved_by_user_id: null,
      rejected_at_iso: null,
      rejection_reason: null,
      created_at_iso: '2026-12-01T00:00:00.000Z',
      updated_at_iso: '2026-12-01T00:00:00.000Z',
    } as CampaignDbRow);
    expect(mappedCamp.estimatedAiCostMicroUsd).toBe(0);
  });

  it('handles offer CRUD lifecycle (insert, get, list, archive)', async () => {
    const { d1, cleanup } = await createStudioDb();
    try {
      const inserted = await insertPilotAffiliateOffer(d1, {
        id: 'off_1',
        orgId: 'org_1',
        userId: 'u_1',
        vertical: 'saas',
        productName: 'Acme CRM',
        officialWebsiteUrl: 'https://acme.example.com',
        referralUrl: 'https://acme.example.com/?ref=u1',
        commissionTerms: '30% recurring',
        targetAudience: 'SMB founders',
        targetMarket: 'US',
        productInfoSource: 'manual',
        createdAtIso: '2026-12-01T00:00:00.000Z',
      });
      expect(inserted.status).toBe('active');

      const fetched = await getPilotAffiliateOfferById(d1, {
        offerId: 'off_1',
        orgId: 'org_1',
        userId: 'u_1',
      });
      expect(fetched?.productName).toBe('Acme CRM');

      const list = await listPilotAffiliateOffers(d1, { orgId: 'org_1', userId: 'u_1' });
      expect(list).toHaveLength(1);

      const archived = await archivePilotAffiliateOffer(d1, {
        offerId: 'off_1',
        orgId: 'org_1',
        userId: 'u_1',
        nowIso: '2026-12-02T00:00:00.000Z',
      });
      expect(archived).toBe(true);

      const missing = await getPilotAffiliateOfferById(d1, {
        offerId: 'off_1',
        orgId: 'org_1',
        userId: 'u_1',
      });
      expect(missing).toBeNull();

      const archiveAgain = await archivePilotAffiliateOffer(d1, {
        offerId: 'off_1',
        orgId: 'org_1',
        userId: 'u_1',
        nowIso: '2026-12-02T00:00:00.000Z',
      });
      expect(archiveAgain).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('handles campaign idempotency, pack updates, optimistic locking, and approval', async () => {
    const { d1, cleanup } = await createStudioDb();
    try {
      const baseInput = {
        id: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        offerId: 'off_1',
        idempotencyKey: 'idem_1',
        payloadHash: 'hash_a',
        vertical: 'saas' as const,
        campaignName: 'AI CRM Launch Pack',
        referralUrl: 'https://partner.example.com/ref/pilot',
        targetMarket: 'US',
        provenance: 'live_provider' as const,
        provenanceLabel: 'Live',
        pack: SAMPLE_PACK,
        estimatedAiCostMicroUsd: 1200,
        nowIso: '2026-12-01T00:00:00.000Z',
      };

      const created = await insertPilotAffiliateCampaign(d1, baseInput);
      expect(created.outcome).toBe('created');

      const replayed = await insertPilotAffiliateCampaign(d1, { ...baseInput, id: 'camp_2' });
      expect(replayed.outcome).toBe('replayed');

      const conflict = await insertPilotAffiliateCampaign(d1, {
        ...baseInput,
        id: 'camp_3',
        payloadHash: 'hash_b',
      });
      expect(conflict).toEqual({ outcome: 'conflict', existingId: 'camp_1' });

      const listed = await listPilotAffiliateCampaigns(d1, { orgId: 'org_1', userId: 'u_1' });
      expect(listed).toHaveLength(1);

      const notFoundUpdate = await updatePilotAffiliateCampaignPack(d1, {
        campaignId: 'missing',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 1,
        pack: SAMPLE_PACK,
        nowIso: '2026-12-01T01:00:00.000Z',
      });
      expect(notFoundUpdate.outcome).toBe('not_found');

      const staleUpdate = await updatePilotAffiliateCampaignPack(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 99,
        pack: SAMPLE_PACK,
        nowIso: '2026-12-01T01:00:00.000Z',
      });
      expect(staleUpdate).toEqual({ outcome: 'stale_version', currentVersion: 1 });

      const updated = await updatePilotAffiliateCampaignPack(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 1,
        pack: { ...SAMPLE_PACK, campaignTitle: 'Updated Pack' },
        nowIso: '2026-12-01T01:00:00.000Z',
      });
      expect(updated.outcome).toBe('updated');
      if (updated.outcome === 'updated') {
        expect(updated.record.version).toBe(2);
        expect(updated.record.campaignName).toBe('Updated Pack');
      }

      const missingApprove = await approvePilotAffiliateCampaign(d1, {
        campaignId: 'missing',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 1,
        nowIso: '2026-12-01T02:00:00.000Z',
      });
      expect(missingApprove.outcome).toBe('not_found');

      const staleApprove = await approvePilotAffiliateCampaign(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 1,
        nowIso: '2026-12-01T02:00:00.000Z',
      });
      expect(staleApprove).toEqual({ outcome: 'stale_version', currentVersion: 2 });

      const approved = await approvePilotAffiliateCampaign(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 2,
        nowIso: '2026-12-01T02:00:00.000Z',
      });
      expect(approved.outcome).toBe('approved');

      await d1
        .prepare(`UPDATE pilot_affiliate_campaigns SET review_state = 'rejected' WHERE id = ?`)
        .bind('camp_1')
        .run();
      const rejectedApprove = await approvePilotAffiliateCampaign(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 3,
        nowIso: '2026-12-01T02:30:00.000Z',
      });
      expect(rejectedApprove.outcome).toBe('already_finalized');

      await d1
        .prepare(`UPDATE pilot_affiliate_campaigns SET review_state = 'approved' WHERE id = ?`)
        .bind('camp_1')
        .run();

      const alreadyApproved = await approvePilotAffiliateCampaign(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 3,
        nowIso: '2026-12-01T03:00:00.000Z',
      });
      expect(alreadyApproved.outcome).toBe('already_approved');

      const finalizedUpdate = await updatePilotAffiliateCampaignPack(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
        expectedVersion: 3,
        pack: SAMPLE_PACK,
        nowIso: '2026-12-01T04:00:00.000Z',
      });
      expect(finalizedUpdate.outcome).toBe('already_finalized');

      const loaded = await getPilotAffiliateCampaignById(d1, {
        campaignId: 'camp_1',
        orgId: 'org_1',
        userId: 'u_1',
      });
      expect(loaded?.reviewState).toBe('approved');
    } finally {
      cleanup();
    }
  });

  it('reads back partner performance entries by externalRefId', async () => {
    const { d1, cleanup } = await createStudioDb();
    try {
      const missing = await getPartnerPerformanceEntryByRef(d1, {
        orgId: 'org_1',
        userId: 'u_1',
        externalRefId: 'ref_missing',
      });
      expect(missing).toBeNull();

      await recordPartnerPerformanceReport(d1, {
        id: 'perf_1',
        orgId: 'org_1',
        userId: 'u_1',
        campaignId: 'camp_1',
        offerId: 'off_1',
        vertical: 'crypto',
        reportSource: 'partner_csv',
        reportPeriod: '2026-12',
        externalRefId: 'ref_100',
        clicksCount: 42,
        signupsCount: 5,
        qualifiedConversions: 2,
        pendingCommissionCents: 0,
        confirmedCommissionCents: 3500,
        currency: 'usd',
        notes: 'Initial payout',
        nowIso: '2026-12-01T00:00:00.000Z',
        nowMs: 1796083200000,
      });

      const found = await getPartnerPerformanceEntryByRef(d1, {
        orgId: 'org_1',
        userId: 'u_1',
        externalRefId: 'ref_100',
      });
      expect(found?.confirmedCommissionCents).toBe(3500);
      expect(found?.currency).toBe('USD');
      expect(found?.clicksCount).toBe(42);
    } finally {
      cleanup();
    }
  });
});
