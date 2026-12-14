/**
 * Unit Tests for Forest YouTube Analytics Fetcher
 * Covers averageViewPercentage parsing and fetchYouTubeTrafficSourceSplit.
 *
 * @module forest/analytics/__tests__/youtube-analytics-fetcher.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn(() => true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import {
  fetchYouTubeAnalytics,
  fetchYouTubeTrafficSourceSplit,
} from '../youtube-analytics-fetcher';

const RANGE = { start: '2026-12-01', end: '2026-12-15' };

describe('forest/analytics/youtube-analytics-fetcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(shouldAllowRequest).mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('fetchYouTubeAnalytics', () => {
    it('requests averageViewPercentage and parses all 11 columns', async () => {
      const row: [string, string, ...number[]] = [
        'vid-1', '2026-12-10', 420, 310, 44, 2000, 5.2, 35, 6, 4, 78.5,
      ];
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(JSON.stringify({ rows: [row] }), { status: 200 })),
      );

      const rows = await fetchYouTubeAnalytics('tok', ['vid-1'], RANGE);

      const calledUrl = new URL(vi.mocked(fetch).mock.calls[0]?.[0] as string);
      expect(calledUrl.searchParams.get('metrics')).toContain('averageViewPercentage');
      expect(rows).toEqual([
        {
          videoId: 'vid-1',
          date: '2026-12-10',
          views: 420,
          estimatedMinutesWatched: 310,
          averageViewDuration: 44,
          impressions: 2000,
          impressionClickThroughRate: 5.2,
          likes: 35,
          comments: 6,
          shares: 4,
          averageViewPercentage: 78.5,
        },
      ]);
      expect(recordSuccess).toHaveBeenCalledWith('youtube');
    });

    it('returns empty array when videoIds is empty or circuit breaker is open', async () => {
      expect(await fetchYouTubeAnalytics('tok', [], RANGE)).toEqual([]);

      vi.mocked(shouldAllowRequest).mockReturnValue(false);
      expect(await fetchYouTubeAnalytics('tok', ['vid-1'], RANGE)).toEqual([]);
    });

    it('records failure and throws on non-OK HTTP response', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('quota exceeded', { status: 429 })),
      );

      await expect(fetchYouTubeAnalytics('tok', ['vid-1'], RANGE)).rejects.toThrow(
        'YouTube Analytics API 429',
      );
      expect(recordFailure).toHaveBeenCalled();
    });
  });

  describe('fetchYouTubeTrafficSourceSplit', () => {
    it('queries insightTrafficSourceType and separates SHORTS, YT_SEARCH, EXT_URL, and OTHER', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              rows: [
                ['SHORTS', 500],
                ['YT_SEARCH', 300],
                ['EXT_URL', 150],
                ['BROWSE', 50],
              ],
            }),
            { status: 200 },
          ),
        ),
      );

      const split = await fetchYouTubeTrafficSourceSplit('tok', 'vid-1', RANGE);

      const calledUrl = new URL(vi.mocked(fetch).mock.calls[0]?.[0] as string);
      expect(calledUrl.searchParams.get('dimensions')).toBe('insightTrafficSourceType');
      expect(calledUrl.searchParams.get('metrics')).toBe('views');
      expect(calledUrl.searchParams.get('filters')).toBe('video==vid-1');

      expect(split).toEqual({
        videoId: 'vid-1',
        totalViews: 1000,
        shortsViews: 500,
        searchViews: 300,
        externalViews: 150,
        otherViews: 50,
        shortsFeedShare: 0.5,
        searchShare: 0.3,
        externalShare: 0.15,
        otherShare: 0.05,
      });
    });

    it('returns zeroed split for empty videoId, empty rows, or open circuit breaker', async () => {
      const emptyId = await fetchYouTubeTrafficSourceSplit('tok', '   ', RANGE);
      expect(emptyId.totalViews).toBe(0);

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(JSON.stringify({ rows: [] }), { status: 200 })),
      );
      const noRows = await fetchYouTubeTrafficSourceSplit('tok', 'vid-2', RANGE);
      expect(noRows.totalViews).toBe(0);
      expect(noRows.shortsFeedShare).toBe(0);

      vi.mocked(shouldAllowRequest).mockReturnValue(false);
      const openCb = await fetchYouTubeTrafficSourceSplit('tok', 'vid-3', RANGE);
      expect(openCb.totalViews).toBe(0);
    });

    it('records failure and throws when traffic source API fails', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('forbidden', { status: 403 })),
      );

      await expect(fetchYouTubeTrafficSourceSplit('tok', 'vid-err', RANGE)).rejects.toThrow(
        'YouTube Analytics API 403',
      );
      expect(recordFailure).toHaveBeenCalled();
    });
  });
});
