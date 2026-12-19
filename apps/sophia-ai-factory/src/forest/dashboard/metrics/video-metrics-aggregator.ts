/**
 * @module forest/dashboard/metrics/video-metrics-aggregator
 * Campaign and video render metrics aggregation.
 */

import { createServerClient, getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type { Campaign } from '@/seed/types';
import {
  readWorkspaceVideoHistory,
  type WorkspaceVideoHistoryItem,
} from '@/tree/video/history/workspace-video-history-reader';
import type { DashboardResult, CampaignMetrics } from './types';

async function loadSunTzuHistorySafe(
  userId: string,
  limit: number,
): Promise<WorkspaceVideoHistoryItem[]> {
  try {
    if (typeof getD1 !== 'function') return [];
    const d1 = await getD1();
    if (!d1) return [];
    return await readWorkspaceVideoHistory(d1, userId, { limit });
  } catch {
    return [];
  }
}

function mapHistoryItemToCampaign(
  item: WorkspaceVideoHistoryItem,
  userId: string,
): Campaign {
  const status = item.videoUrl || item.state === 'published' || item.state === 'rendered'
    ? 'completed'
    : item.state === 'failed'
      ? 'failed'
      : 'processing_video';
  const timestamp = new Date(item.verifiedAtMs ?? item.updatedAtMs).toISOString();
  return {
    id: item.campaignId,
    user_id: userId,
    title: item.title,
    topic: item.niche ?? 'Affiliate Video',
    status,
    video_url: item.videoUrl ?? undefined,
    created_at: timestamp,
    updated_at: timestamp,
  } as Campaign;
}

/**
 * Fetch campaign-specific metrics
 */
export async function fetchCampaignMetrics(
  userId: string
): Promise<DashboardResult<CampaignMetrics>> {
  try {
    const db = createServerClient();

    const result = await db
      .from('campaigns')
      .select('id, status, created_at, video_url', { count: 'exact' })
      .eq('user_id', userId);

    if (result.error) {
      throw new Error(result.error.message);
    }

    const campaigns = (result.data as unknown as Campaign[]) || [];
    const existingIds = new Set(campaigns.map((c) => c.id));
    const sunTzuHistory = await loadSunTzuHistorySafe(userId, 200);
    const uniqueSunTzuByCampaign = new Map<string, WorkspaceVideoHistoryItem>();
    for (const item of sunTzuHistory) {
      if (!existingIds.has(item.campaignId) && !uniqueSunTzuByCampaign.has(item.campaignId)) {
        uniqueSunTzuByCampaign.set(item.campaignId, item);
      }
    }
    const sunTzuCampaigns = Array.from(uniqueSunTzuByCampaign.values());

    const total = campaigns.length + sunTzuCampaigns.length;
    const completed =
      campaigns.filter((c) => c.status === 'completed').length +
      sunTzuCampaigns.filter(
        (r) => Boolean(r.videoUrl) || r.state === 'published' || r.state === 'rendered',
      ).length;
    const failed =
      campaigns.filter((c) => c.status === 'failed').length +
      sunTzuCampaigns.filter((r) => !r.videoUrl && r.state === 'failed').length;
    const active =
      campaigns.filter((c) =>
        ['queued', 'processing_script', 'processing_video'].includes(c.status),
      ).length +
      sunTzuCampaigns.filter(
        (r) =>
          !r.videoUrl &&
          ['approval_pending', 'render_queued', 'publish_queued'].includes(r.state),
      ).length;
    const videosGenerated =
      campaigns.filter((c) => !!c.video_url).length +
      sunTzuHistory.filter((r) => Boolean(r.videoUrl)).length;

    // Success rate: completed / (completed + failed) avoiding division by zero
    const successRate = completed + failed > 0
      ? (completed / (completed + failed)) * 100
      : 0;

    const allDates = [
      ...campaigns.map((c) => c.created_at),
      ...sunTzuCampaigns.map((r) => new Date(r.verifiedAtMs ?? r.updatedAtMs).toISOString()),
    ].filter((d): d is string => Boolean(d));
    const lastCampaignDate = allDates.sort(
      (a, b) => new Date(b).getTime() - new Date(a).getTime(),
    )[0];

    return {
      ok: true,
      data: {
        totalCampaigns: total,
        activeCampaigns: active,
        completedCampaigns: completed,
        failedCampaigns: failed,
        totalVideosGenerated: videosGenerated,
        successRate,
        lastCampaignDate: lastCampaignDate || undefined,
      },
    };
  } catch (error) {
    logger.error('[dashboard] Failed to fetch campaign metrics', toError(error));
    return {
      ok: false,
      error: 'Failed to fetch campaign metrics',
    };
  }
}

/**
 * Fetch recent campaigns for a user
 */
export async function fetchRecentCampaigns(
  userId: string,
  limit: number = 10
): Promise<DashboardResult<Campaign[]>> {
  try {
    const db = createServerClient();

    const result = await db
      .from('campaigns')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (result.error) {
      throw new Error(result.error.message);
    }

    const campaigns = (result.data as unknown as Campaign[]) || [];
    const seenIds = new Set(campaigns.map((c) => c.id));
    const sunTzuHistory = await loadSunTzuHistorySafe(userId, limit);

    const merged: Campaign[] = [...campaigns];
    for (const item of sunTzuHistory) {
      if (seenIds.has(item.campaignId)) continue;
      seenIds.add(item.campaignId);
      merged.push(mapHistoryItemToCampaign(item, userId));
    }

    merged.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    return {
      ok: true,
      data: merged.slice(0, limit),
    };
  } catch (error) {
    logger.error('[dashboard] Failed to fetch recent campaigns', toError(error));
    return {
      ok: false,
      error: 'Failed to fetch recent campaigns',
    };
  }
}
