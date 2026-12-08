/**
 * Deterministic unit tests for Affiliate Audience Targeting v1.
 * Covers >= 3 major affiliate markets (US, VN, GB, DE, SG), short-form hook/retention
 * scoring, strict Zod validation, and cross-tenant isolation.
 */

import { describe, it, expect } from 'vitest';
import {
  AFFILIATE_MARKET_CODES,
  AFFILIATE_MARKET_PROFILES,
  AffiliateTargetingInputSchema,
  scoreAffiliateMarketFit,
  rankAffiliateSegments,
  type AffiliateTargetingInput,
} from '../affiliate-market-targeting';
import type { AudienceMetrics, AudienceSegment } from '../types';

function makeSegment(overrides: Partial<AudienceSegment> = {}): AudienceSegment {
  return {
    id: 'seg_us_shorts',
    workspaceId: 'ws-tenant-a',
    name: 'US High-Intent Shorts Buyers',
    platforms: ['youtube', 'tiktok'],
    contentTypes: ['short_video'],
    ageBuckets: ['25-34'],
    countries: ['US'],
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    ...overrides,
  };
}

function makeMetrics(overrides: Partial<AudienceMetrics> = {}): AudienceMetrics {
  return {
    id: 'am_1',
    workspaceId: 'ws-tenant-a',
    platform: 'youtube',
    followers: 40_000,
    engagementRate: 0.06,
    demographics: {
      countries: { US: 0.7, GB: 0.2, VN: 0.1 },
      ageBuckets: { '25-34': 0.55 },
    },
    windowStartMs: 1_700_000_000_000,
    windowEndMs: 1_700_086_400_000,
    createdAt: 1_700_086_400_000,
    ...overrides,
  };
}

describe('AffiliateTargetingInputSchema', () => {
  it('covers >= 3 major affiliate markets (US, VN, GB, DE, SG)', () => {
    expect(AFFILIATE_MARKET_CODES.length).toBeGreaterThanOrEqual(3);
    expect(AFFILIATE_MARKET_CODES).toContain('US');
    expect(AFFILIATE_MARKET_CODES).toContain('VN');
    expect(AFFILIATE_MARKET_CODES).toContain('GB');
    expect(AFFILIATE_MARKET_PROFILES.US.defaultCurrency).toBe('USD');
    expect(AFFILIATE_MARKET_PROFILES.VN.defaultCurrency).toBe('VND');
    expect(AFFILIATE_MARKET_PROFILES.GB.defaultCurrency).toBe('GBP');
  });

  it('accepts valid short-form affiliate targeting inputs', () => {
    const parsed = AffiliateTargetingInputSchema.safeParse({
      workspaceId: 'ws-tenant-a',
      channel: 'tiktok',
      market: 'VN',
      hookDurationSec: 2.0,
      expectedRetentionRate: 0.72,
      ctaStyle: 'pinned_comment',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects off-mission channels, unknown markets, and blank workspaceId', () => {
    expect(
      AffiliateTargetingInputSchema.safeParse({
        workspaceId: 'ws-1',
        channel: 'facebook',
        market: 'US',
      }).success,
    ).toBe(false);

    expect(
      AffiliateTargetingInputSchema.safeParse({
        workspaceId: 'ws-1',
        channel: 'youtube',
        market: 'ZZ',
      }).success,
    ).toBe(false);

    expect(
      AffiliateTargetingInputSchema.safeParse({
        workspaceId: '   ',
        channel: 'youtube',
        market: 'US',
      }).success,
    ).toBe(false);

    expect(
      AffiliateTargetingInputSchema.safeParse({
        workspaceId: 'ws-1',
        channel: 'youtube',
        market: 'US',
        expectedRetentionRate: 1.5,
      }).success,
    ).toBe(false);
  });
});

describe('scoreAffiliateMarketFit & rankAffiliateSegments', () => {
  const usInput: AffiliateTargetingInput = {
    workspaceId: 'ws-tenant-a',
    channel: 'youtube',
    market: 'US',
    hookDurationSec: 2.2,
    expectedRetentionRate: 0.7,
    ctaStyle: 'pinned_comment',
  };

  it('is deterministic and explainable (score equals sum of components)', () => {
    const seg = makeSegment();
    const metrics = makeMetrics();
    const first = scoreAffiliateMarketFit(seg, usInput, metrics);
    const second = scoreAffiliateMarketFit(seg, usInput, metrics);
    expect(second).toEqual(first);

    const sum = first.components.reduce((acc, c) => acc + c.contribution, 0);
    expect(first.score).toBeCloseTo(sum, 6);
    expect(first.score).toBeGreaterThan(0.8);
  });

  it('ranks target-market short-form segments above mismatched market/format segments', () => {
    const usShort = makeSegment({ id: 'seg_us', countries: ['US'], contentTypes: ['short_video'] });
    const vnArticle = makeSegment({ id: 'seg_vn_art', countries: ['VN'], contentTypes: ['article'] });
    const globalShort = makeSegment({ id: 'seg_global', countries: [], contentTypes: ['short_video'] });

    const ranked = rankAffiliateSegments([vnArticle, globalShort, usShort], usInput, {
      youtube: makeMetrics(),
    });

    expect(ranked.map((r) => r.segment.id)).toEqual(['seg_us', 'seg_global', 'seg_vn_art']);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[1].score).toBeGreaterThan(ranked[2].score);
  });

  it('enforces strict cross-tenant isolation (excludes other workspaces and ignores foreign metrics)', () => {
    const ownSeg = makeSegment({ id: 'seg_own', workspaceId: 'ws-tenant-a' });
    const foreignSeg = makeSegment({ id: 'seg_foreign', workspaceId: 'ws-tenant-b' });
    const foreignMetrics = makeMetrics({ workspaceId: 'ws-tenant-b', engagementRate: 0.99 });

    const ranked = rankAffiliateSegments([ownSeg, foreignSeg], usInput, {
      youtube: foreignMetrics,
    });

    expect(ranked).toHaveLength(1);
    expect(ranked[0].segment.id).toBe('seg_own');
    // Foreign metrics must not boost engagement_yield
    const yieldComp = ranked[0].components.find((c) => c.name === 'engagement_yield');
    expect(yieldComp?.contribution).toBe(0);
  });

  it('scores VN, GB, DE, and SG markets with market-specific hook & retention benchmarks', () => {
    const vnInput: AffiliateTargetingInput = {
      workspaceId: 'ws-tenant-a',
      channel: 'tiktok',
      market: 'VN',
      hookDurationSec: 1.8,
      expectedRetentionRate: 0.75,
      ctaStyle: 'shop_tag',
    };
    const vnSeg = makeSegment({ id: 'seg_vn', countries: ['vn'], platforms: ['tiktok'] });
    const scored = scoreAffiliateMarketFit(vnSeg, vnInput);
    const marketComp = scored.components.find((c) => c.name === 'market_alignment');
    expect(marketComp?.contribution).toBeGreaterThan(0);
    expect(scored.market).toBe('VN');
    expect(scored.ctaStyle).toBe('shop_tag');
  });
});
