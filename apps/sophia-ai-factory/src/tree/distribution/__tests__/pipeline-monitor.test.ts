/**
 * Deterministic unit tests for Publish Pipeline Monitor & Distribution Analytics.
 * Covers short-form channel lock (YT Shorts, TikTok, IG Reels), p95 latency,
 * publish success rate, zero-post stall, failure taxonomy, and tenant isolation.
 */

import { describe, it, expect } from 'vitest';
import {
  SHORT_FORM_VIDEO_CHANNELS,
  normalizeShortFormChannel,
  normalizeTimestampMs,
  classifyPublishFailure,
  computeP95LatencyMs,
  groupShortFormRows,
  evaluateShortFormChannelHealth,
  type PipelinePostSample,
} from '../pipeline-monitor';
import { aggregateDistributionAnalytics } from '../analytics';
import type { DistributionAsset } from '@/seed/types/creative-domain';

describe('Publish Pipeline Monitor (short-form video channels)', () => {
  it('supports strictly YouTube Shorts, TikTok, and Instagram Reels', () => {
    expect(SHORT_FORM_VIDEO_CHANNELS).toEqual(['youtube', 'tiktok', 'instagram']);
    expect(normalizeShortFormChannel('youtube')).toBe('youtube');
    expect(normalizeShortFormChannel('youtube_shorts')).toBe('youtube');
    expect(normalizeShortFormChannel('tiktok')).toBe('tiktok');
    expect(normalizeShortFormChannel('instagram_reels')).toBe('instagram');

    // Off-mission text social networks must be rejected
    expect(normalizeShortFormChannel('x')).toBeNull();
    expect(normalizeShortFormChannel('twitter')).toBeNull();
    expect(normalizeShortFormChannel('facebook')).toBeNull();
    expect(normalizeShortFormChannel('whatsapp')).toBeNull();
    expect(normalizeShortFormChannel('blog')).toBeNull();
    expect(normalizeShortFormChannel('linkedin')).toBeNull();
  });

  it('normalizes both Unix seconds and Unix milliseconds', () => {
    expect(normalizeTimestampMs(1_700_000_000)).toBe(1_700_000_000_000);
    expect(normalizeTimestampMs(1_700_000_000_000)).toBe(1_700_000_000_000);
    expect(normalizeTimestampMs(0)).toBe(0);
    expect(normalizeTimestampMs(-100)).toBe(0);
  });

  it('classifies raw publish errors into bounded failure taxonomy categories', () => {
    expect(classifyPublishFailure('401 Unauthorized invalid_grant')).toBe('auth_failure');
    expect(classifyPublishFailure('Unauthorized')).toBe('auth_failure');
    expect(classifyPublishFailure('Authentication failed')).toBe('auth_failure');
    expect(classifyPublishFailure('Token expired')).toBe('auth_failure');
    expect(classifyPublishFailure('HTTP 429 Too Many Requests rate_limit')).toBe('rate_limit');
    expect(classifyPublishFailure('Request throttled')).toBe('rate_limit');
    expect(classifyPublishFailure('Too Many Requests')).toBe('rate_limit');
    expect(classifyPublishFailure('YouTube daily_limit quota exceeded')).toBe('quota_exceeded');
    expect(classifyPublishFailure('Request timeout after 30s')).toBe('timeout');
    expect(classifyPublishFailure('Request timed out')).toBe('timeout');
    expect(classifyPublishFailure('Upload aborted')).toBe('timeout');
    expect(classifyPublishFailure('Video rejected: copyright strike')).toBe('policy_violation');
    expect(classifyPublishFailure('ECONNRESET socket hang up')).toBe('network_error');
    expect(classifyPublishFailure('503 upstream unavailable api_error')).toBe('server_error');
    expect(classifyPublishFailure(null)).toBe('unknown');
    expect(classifyPublishFailure('unclassified custom failure')).toBe('unknown');
  });

  it('ignores zero-valued scheduled_at or posted_at to prevent bogus p95 latency spikes', () => {
    const now = 1_700_000_000_000;
    const hourAgo = now - 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

    const rows: PipelinePostSample[] = [
      { workspace_id: 'ws-1', platform: 'youtube', status: 'published', error: null, created_at: now - 1000, scheduled_at: 0, posted_at: now },
      { workspace_id: 'ws-1', platform: 'youtube', status: 'published', error: null, created_at: now - 1000, scheduled_at: now - 3000, posted_at: now - 1000 },
    ];

    const evalResult = evaluateShortFormChannelHealth(rows, hourAgo, sevenDaysAgo);
    expect(evalResult.p95LatencyMs).toBe(2000);
  });

  it('computes nearest-rank p95 latency and clamps negative values to 0', () => {
    expect(computeP95LatencyMs([])).toBe(0);
    expect(computeP95LatencyMs([-500, -10])).toBe(0);
    const samples = Array.from({ length: 20 }, (_, i) => (i + 1) * 1000); // 1s..20s
    expect(computeP95LatencyMs(samples)).toBe(19_000);
  });

  it('groups rows safely even when workspace_id contains colons and drops off-mission platforms', () => {
    const now = 1_700_000_000_000;
    const rows: PipelinePostSample[] = [
      { workspace_id: 'org:ws:1', platform: 'youtube_shorts', status: 'published', error: null, created_at: now, scheduled_at: now, posted_at: now + 1000 },
      { workspace_id: 'org:ws:1', platform: 'x', status: 'failed', error: 'timeout', created_at: now, scheduled_at: now, posted_at: null },
      { workspace_id: 'org:ws:1', platform: 'blog', status: 'failed', error: '500', created_at: now, scheduled_at: now, posted_at: null },
      { workspace_id: '   ', platform: 'tiktok', status: 'failed', error: 'timeout', created_at: now, scheduled_at: now, posted_at: null },
    ];

    const groups = groupShortFormRows(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0].workspaceId).toBe('org:ws:1');
    expect(groups[0].platform).toBe('youtube');
  });

  it('triggers failure_rate_spike with categorized taxonomy and computes publishSuccessRate', () => {
    const now = 1_700_000_000_000;
    const hourAgo = now - 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

    const rows: PipelinePostSample[] = [
      { workspace_id: 'ws-1', platform: 'tiktok', status: 'failed', error: 'HTTP 429 rate_limit', created_at: now - 1000, scheduled_at: now - 2000, posted_at: null },
      { workspace_id: 'ws-1', platform: 'tiktok', status: 'failed', error: 'Request timeout', created_at: now - 1000, scheduled_at: now - 2000, posted_at: null },
      { workspace_id: 'ws-1', platform: 'tiktok', status: 'failed', error: null, created_at: now - 1000, scheduled_at: now - 2000, posted_at: null },
      { workspace_id: 'ws-1', platform: 'tiktok', status: 'published', error: null, created_at: now - 1000, scheduled_at: now - 5000, posted_at: now - 2000 },
    ];

    const evalResult = evaluateShortFormChannelHealth(rows, hourAgo, sevenDaysAgo);
    expect(evalResult.shouldAlert).toBe(true);
    expect(evalResult.alertReasons).toContain('failure_rate_spike');
    expect(evalResult.publishSuccessRate).toBeCloseTo(0.25, 6);
    expect(evalResult.failureRate).toBeCloseTo(0.75, 6);
    expect(evalResult.p95LatencyMs).toBe(3000);
    expect(evalResult.failureTaxonomy).toEqual({
      rate_limit: 1,
      timeout: 1,
      unknown: 1,
    });
  });

  it('triggers latency_p95_spike when p95 exceeds 2x baseline', () => {
    const now = 1_700_000_000_000;
    const hourAgo = now - 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const baselineTime = now - 3 * 60 * 60 * 1000;

    const rows: PipelinePostSample[] = [
      { workspace_id: 'ws-1', platform: 'instagram', status: 'published', error: null, created_at: baselineTime, scheduled_at: baselineTime, posted_at: baselineTime + 2000 },
      { workspace_id: 'ws-1', platform: 'instagram', status: 'published', error: null, created_at: now - 1000, scheduled_at: now - 10_000, posted_at: now - 1000 },
    ];

    const evalResult = evaluateShortFormChannelHealth(rows, hourAgo, sevenDaysAgo);
    expect(evalResult.shouldAlert).toBe(true);
    expect(evalResult.alertReasons).toEqual(['latency_p95_spike']);
    expect(evalResult.p95LatencyMs).toBe(9000);
    expect(evalResult.baselineP95LatencyMs).toBe(2000);
  });

  it('triggers zero_post_stall when current hour drops below 20% of baseline (>5 posts/hr)', () => {
    const now = 1_700_000_000_000;
    const hourAgo = now - 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const baselineTime = now - 4 * 60 * 60 * 1000;

    // 1000 baseline posts over 167h = ~5.99 posts/hour (> 5 min baseline), 0 in current hour
    const baselineRows: PipelinePostSample[] = Array.from({ length: 1000 }, () => ({
      workspace_id: 'ws-1',
      platform: 'youtube',
      status: 'published',
      error: null,
      created_at: baselineTime,
      scheduled_at: baselineTime,
      posted_at: baselineTime + 1500,
    }));

    const evalResult = evaluateShortFormChannelHealth(baselineRows, hourAgo, sevenDaysAgo);
    expect(evalResult.zeroPostStall).toBe(true);
    expect(evalResult.shouldAlert).toBe(true);
    expect(evalResult.alertReasons).toContain('zero_post_stall');
    expect(evalResult.publishSuccessRate).toBe(0);
  });
});

describe('aggregateDistributionAnalytics', () => {
  it('aggregates views, weighted retention, affiliate CTR, and enforces workspace + short-form isolation', () => {
    const nowSec = Math.floor(1_700_000_000_000 / 1000);
    const assets: DistributionAsset[] = [
      {
        id: 'dast_1',
        workspaceId: 'ws-alpha',
        planId: 'plan-1',
        assetId: 'vid-1',
        channel: 'youtube',
        status: 'posted',
        scheduledAt: nowSec - 100,
        postedAt: nowSec - 90,
        analytics: { views: 10_000, retentionRate: 0.7, affiliateClicks: 300, affiliateConversions: 12, affiliateRevenueUsd: 240 },
        createdAt: nowSec - 100,
      },
      {
        id: 'dast_2',
        workspaceId: 'ws-alpha',
        planId: 'plan-1',
        assetId: 'vid-2',
        channel: 'tiktok',
        status: 'posted',
        scheduledAt: nowSec - 100,
        postedAt: nowSec - 90,
        analytics: { views: 20_000, completionRate: 0.55, affiliateClicks: 500, affiliateConversions: 20, affiliateRevenueUsd: 400 },
        createdAt: nowSec - 100,
      },
      // Cross-tenant asset must be strictly excluded
      {
        id: 'dast_other',
        workspaceId: 'ws-beta',
        planId: 'plan-other',
        assetId: 'vid-secret',
        channel: 'youtube',
        status: 'posted',
        scheduledAt: nowSec - 100,
        postedAt: nowSec - 90,
        analytics: { views: 999_999, retentionRate: 0.99, affiliateClicks: 50_000, affiliateRevenueUsd: 99_999 },
        createdAt: nowSec - 100,
      },
      // Off-mission platform must be excluded
      {
        id: 'dast_offmission',
        workspaceId: 'ws-alpha',
        planId: 'plan-1',
        assetId: 'post-x',
        channel: 'x',
        status: 'posted',
        scheduledAt: nowSec - 100,
        postedAt: nowSec - 90,
        analytics: { views: 5000, affiliateClicks: 100 },
        createdAt: nowSec - 100,
      },
    ];

    const summary = aggregateDistributionAnalytics(assets, {
      workspaceId: 'ws-alpha',
      windowDays: 30,
      nowMs: 1_700_000_000_000,
    });

    expect(summary.totals.totalAssets).toBe(2);
    expect(summary.totals.views).toBe(30_000);
    expect(summary.totals.affiliateClicks).toBe(800);
    expect(summary.totals.affiliateClickThroughRate).toBeCloseTo(800 / 30_000, 6);
    // Weighted retention: (10000*0.7 + 20000*0.55) / 30000 = 18000 / 30000 = 0.6
    expect(summary.totals.averageRetentionRate).toBeCloseTo(0.6, 6);
    expect(summary.totals.affiliateRevenueUsd).toBe(640);
    expect(summary.byChannel.youtube.views).toBe(10_000);
    expect(summary.byChannel.tiktok.views).toBe(20_000);
    expect(summary.byChannel.instagram.views).toBe(0);
  });
});
