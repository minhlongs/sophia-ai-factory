/**
 * YouTube Analytics API fetcher.
 * Fetches per-video daily metrics (including averageViewPercentage) and
 * traffic source splits (`SHORTS` vs `YT_SEARCH` vs `EXT_URL`/OTHER)
 * via YouTube Analytics Reporting API v2.
 *
 * Layer: forest/analytics | LOC: < 200 | Zero :any
 * @module forest/analytics/youtube-analytics-fetcher
 */

import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

const YT_ANALYTICS_URL = 'https://youtubeanalytics.googleapis.com/v2/reports';
const VALID_YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{1,64}$/;
const FETCH_TIMEOUT_MS = 30_000;

export interface YouTubeAnalyticsRow {
  videoId: string;
  date: string;
  views: number;
  estimatedMinutesWatched: number;
  averageViewDuration: number;
  impressions: number;
  impressionClickThroughRate: number;
  likes: number;
  comments: number;
  shares: number;
  averageViewPercentage: number;
}

export interface YouTubeTrafficSourceSplit {
  videoId: string;
  totalViews: number;
  shortsViews: number;
  searchViews: number;
  externalViews: number;
  otherViews: number;
  shortsFeedShare: number;
  searchShare: number;
  externalShare: number;
  otherShare: number;
}

interface DateRange {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

const METRICS = [
  'views',
  'estimatedMinutesWatched',
  'averageViewDuration',
  'impressions',
  'impressionClickThroughRate',
  'likes',
  'comments',
  'shares',
  'averageViewPercentage',
].join(',');

function emptyTrafficSourceSplit(videoId: string): YouTubeTrafficSourceSplit {
  return {
    videoId,
    totalViews: 0,
    shortsViews: 0,
    searchViews: 0,
    externalViews: 0,
    otherViews: 0,
    shortsFeedShare: 0,
    searchShare: 0,
    externalShare: 0,
    otherShare: 0,
  };
}

function shareRatio(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 10000) / 10000;
}

/**
 * Fetch YouTube analytics for given video IDs over date range.
 * Returns one row per (videoId, date) combination.
 */
export async function fetchYouTubeAnalytics(
  accessToken: string,
  videoIds: string[],
  dateRange: DateRange,
): Promise<YouTubeAnalyticsRow[]> {
  if (videoIds.length === 0) return [];

  if (!shouldAllowRequest('youtube')) {
    logger.warn('[youtube-analytics-fetcher] Circuit breaker open for youtube, returning empty analytics');
    return [];
  }

  const filters = `video==${videoIds.join(',')}`;
  const url = new URL(YT_ANALYTICS_URL);
  url.searchParams.set('ids', 'channel==MINE');
  url.searchParams.set('startDate', dateRange.start);
  url.searchParams.set('endDate', dateRange.end);
  url.searchParams.set('metrics', METRICS);
  url.searchParams.set('dimensions', 'video,day');
  url.searchParams.set('filters', filters);

  try {
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const body = await res.text();
      recordFailure('youtube', classifyError(new Error(`HTTP ${res.status}`)));
      logger.warn('[youtube-analytics-fetcher] API error', { status: res.status, body: body.slice(0, 200) });
      throw new Error(`YouTube Analytics API ${res.status}: ${body.slice(0, 200)}`);
    }

    recordSuccess('youtube');
    const json = await res.json() as {
      columnHeaders?: Array<{ name: string }>;
      rows?: Array<[string, string, ...number[]]>;
    };

    if (!json.rows || json.rows.length === 0) return [];

    // columnHeaders order: video, day, views, estimatedMinutesWatched,
    // averageViewDuration, impressions, impressionClickThroughRate,
    // likes, comments, shares, averageViewPercentage
    return json.rows.map((row) => ({
      videoId: row[0],
      date: row[1],
      views: row[2] ?? 0,
      estimatedMinutesWatched: row[3] ?? 0,
      averageViewDuration: row[4] ?? 0,
      impressions: row[5] ?? 0,
      impressionClickThroughRate: row[6] ?? 0,
      likes: row[7] ?? 0,
      comments: row[8] ?? 0,
      shares: row[9] ?? 0,
      averageViewPercentage: row[10] ?? 0,
    }));
  } catch (error) {
    recordFailure('youtube', classifyError(error));
    throw error;
  }
}

function aggregateTrafficSourceRows(
  videoId: string,
  rows: Array<[string, number]>,
): YouTubeTrafficSourceSplit {
  let shortsViews = 0;
  let searchViews = 0;
  let externalViews = 0;
  let otherViews = 0;

  for (const [sourceType, rawViews] of rows) {
    const views = Number.isFinite(rawViews) && rawViews > 0 ? rawViews : 0;
    if (sourceType === 'SHORTS') {
      shortsViews += views;
    } else if (sourceType === 'YT_SEARCH') {
      searchViews += views;
    } else if (sourceType === 'EXT_URL') {
      externalViews += views;
    } else {
      otherViews += views;
    }
  }

  const totalViews = shortsViews + searchViews + externalViews + otherViews;
  return {
    videoId,
    totalViews,
    shortsViews,
    searchViews,
    externalViews,
    otherViews,
    shortsFeedShare: shareRatio(shortsViews, totalViews),
    searchShare: shareRatio(searchViews, totalViews),
    externalShare: shareRatio(externalViews, totalViews),
    otherShare: shareRatio(otherViews, totalViews),
  };
}

/**
 * Fetch traffic source breakdown for a single video using `dimensions=insightTrafficSourceType`
 * to separate `SHORTS`, `YT_SEARCH`, `EXT_URL`, and `OTHER` views/shares.
 */
export async function fetchYouTubeTrafficSourceSplit(
  accessToken: string,
  videoId: string,
  dateRange: DateRange,
): Promise<YouTubeTrafficSourceSplit> {
  if (!VALID_YOUTUBE_VIDEO_ID.test(videoId)) return emptyTrafficSourceSplit('');

  if (!shouldAllowRequest('youtube')) {
    logger.warn('[youtube-analytics-fetcher] Circuit breaker open for youtube traffic source split');
    return emptyTrafficSourceSplit(videoId);
  }

  const url = new URL(YT_ANALYTICS_URL);
  url.searchParams.set('ids', 'channel==MINE');
  url.searchParams.set('startDate', dateRange.start);
  url.searchParams.set('endDate', dateRange.end);
  url.searchParams.set('metrics', 'views');
  url.searchParams.set('dimensions', 'insightTrafficSourceType');
  url.searchParams.set('filters', `video==${videoId}`);

  try {
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const body = await res.text();
      recordFailure('youtube', classifyHttpStatus(res.status));
      logger.warn('[youtube-analytics-fetcher] Traffic source API error', {
        status: res.status,
        body: body.slice(0, 200),
      });
      throw new Error(`YouTube Analytics API ${res.status}: ${body.slice(0, 200)}`);
    }

    recordSuccess('youtube');
    const json = await res.json() as {
      rows?: Array<[string, number]>;
    };

    if (!json.rows || json.rows.length === 0) {
      return emptyTrafficSourceSplit(videoId);
    }

    return aggregateTrafficSourceRows(videoId, json.rows);
  } catch (error) {
    if (!(error instanceof Error && error.message.startsWith('YouTube Analytics API'))) {
      recordFailure('youtube', classifyError(error));
    }
    throw error;
  }
}
