import { describe, it, expect } from 'vitest';
import type { PerformanceSnapshot } from '../types';
import {
  preferredSnapshotPerVideo,
  buildDimensionRecommendations,
  buildChannelRecommendations,
} from '../strategy-recommendation-builders';

function makeSnapshot(overrides: {
  videoId?: string;
  measurementWindow?: string;
  metrics?: Partial<PerformanceSnapshot['metrics']>;
  contentAttributes?: Partial<PerformanceSnapshot['contentAttributes']>;
} = {}): PerformanceSnapshot {
  return {
    videoId: overrides.videoId ?? 'vid_1',
    productionId: 'prod_1',
    measurementWindow: overrides.measurementWindow ?? '7d',
    publishedAt: '2026-12-01T00:00:00.000Z',
    metrics: {
      views: 1000,
      impressions: 500,
      ctr: 5.5,
      retention: 45,
      averageViewDuration: 30,
      watchMinutes: 500,
      engagementRate: 6,
      performanceScore: 70,
      ...overrides.metrics,
    },
    contentAttributes: {
      topic: 'ai_tools',
      format: 'short_demo',
      length: 'short',
      hookLength: 'punchy',
      titleLength: 'concise',
      thumbnailStyle: 'bold',
      source: 'autonomous_operator',
      ...overrides.contentAttributes,
    },
    baseline: {},
    deltas: {},
    confidence: 'high',
    simulated: false,
  };
}

describe('preferredSnapshotPerVideo', () => {
  it('selects highest-priority measurementWindow (7d > 24h > rolling) per videoId', () => {
    const snapshots = [
      makeSnapshot({ videoId: 'v1', measurementWindow: 'rolling' }),
      makeSnapshot({ videoId: 'v1', measurementWindow: '24h' }),
      makeSnapshot({ videoId: 'v1', measurementWindow: '7d' }),
      makeSnapshot({ videoId: 'v2', measurementWindow: '24h' }),
      makeSnapshot({ videoId: 'v2', measurementWindow: 'rolling' }),
    ];

    const selected = preferredSnapshotPerVideo(snapshots);
    expect(selected).toHaveLength(2);
    expect(selected.find((s) => s.videoId === 'v1')?.measurementWindow).toBe('7d');
    expect(selected.find((s) => s.videoId === 'v2')?.measurementWindow).toBe('24h');
  });
});

describe('buildDimensionRecommendations', () => {
  it('builds medium and high confidence recommendations when spread exceeds minimumDifference', () => {
    const snapshots: PerformanceSnapshot[] = [
      // 4 high-performing short_demo videos vs 4 lower tutorial videos -> high confidence
      ...Array.from({ length: 4 }, (_, i) =>
        makeSnapshot({
          videoId: `best_${i}`,
          metrics: { performanceScore: 88, retention: 55, ctr: 7.5 },
          contentAttributes: { format: 'short_demo', length: 'short', hookLength: 'punchy', titleLength: 'concise' },
        }),
      ),
      ...Array.from({ length: 4 }, (_, i) =>
        makeSnapshot({
          videoId: `weak_${i}`,
          metrics: { performanceScore: 50, retention: 30, ctr: 3.0 },
          contentAttributes: { format: 'long_tutorial', length: 'long', hookLength: 'slow', titleLength: 'verbose' },
        }),
      ),
      // Ignored unknown attribute
      makeSnapshot({
        videoId: 'unk_1',
        contentAttributes: { format: 'unknown' },
      }),
    ];

    const recs = buildDimensionRecommendations(snapshots);
    expect(recs).toHaveLength(4);
    expect(recs.every((r) => r.confidence === 'high')).toBe(true);
    expect(recs.map((r) => r.category)).toEqual(['format', 'length', 'hookLength', 'titleLength']);
  });

  it('returns medium confidence with 2-3 videos per bucket and skips below minimumDifference', () => {
    const snapshots: PerformanceSnapshot[] = [
      makeSnapshot({ videoId: 'a1', metrics: { performanceScore: 80, retention: 40, ctr: 5 }, contentAttributes: { format: 'listicle' } }),
      makeSnapshot({ videoId: 'a2', metrics: { performanceScore: 82, retention: 41, ctr: 5 }, contentAttributes: { format: 'listicle' } }),
      makeSnapshot({ videoId: 'b1', metrics: { performanceScore: 60, retention: 39, ctr: 4.8 }, contentAttributes: { format: 'vlog' } }),
      makeSnapshot({ videoId: 'b2', metrics: { performanceScore: 62, retention: 40, ctr: 4.9 }, contentAttributes: { format: 'vlog' } }),
    ];

    const recs = buildDimensionRecommendations(snapshots);
    expect(recs).toHaveLength(1);
    expect(recs[0].category).toBe('format');
    expect(recs[0].confidence).toBe('medium');
  });
});

describe('buildChannelRecommendations', () => {
  it('returns empty array when fewer than 2 snapshots have >= 100 impressions', () => {
    const res = buildChannelRecommendations([
      makeSnapshot({ videoId: 'v1', metrics: { impressions: 50, ctr: 1, retention: 10 } }),
      makeSnapshot({ videoId: 'v2', metrics: { impressions: 200, ctr: 1, retention: 10 } }),
    ]);
    expect(res).toEqual([]);
  });

  it('emits packaging and retention recommendations with medium/high confidence', () => {
    const mediumSnaps = [
      makeSnapshot({ videoId: 'v1', metrics: { impressions: 300, ctr: 2.5, retention: 25 } }),
      makeSnapshot({ videoId: 'v2', metrics: { impressions: 400, ctr: 3.0, retention: 30 } }),
    ];
    const mediumRecs = buildChannelRecommendations(mediumSnaps);
    expect(mediumRecs).toHaveLength(2);
    expect(mediumRecs.map((r) => r.category)).toEqual(['packaging', 'retention']);
    expect(mediumRecs.every((r) => r.confidence === 'medium')).toBe(true);

    const highSnaps = Array.from({ length: 5 }, (_, i) =>
      makeSnapshot({ videoId: `h_${i}`, metrics: { impressions: 500, ctr: 2.0, retention: 20 } }),
    );
    const highRecs = buildChannelRecommendations(highSnaps);
    expect(highRecs).toHaveLength(2);
    expect(highRecs.every((r) => r.confidence === 'high')).toBe(true);
  });

  it('returns empty array when channel CTR and retention are healthy', () => {
    const healthy = [
      makeSnapshot({ videoId: 'v1', metrics: { impressions: 500, ctr: 6.0, retention: 50 } }),
      makeSnapshot({ videoId: 'v2', metrics: { impressions: 500, ctr: 5.5, retention: 45 } }),
    ];
    expect(buildChannelRecommendations(healthy)).toEqual([]);
  });
});
