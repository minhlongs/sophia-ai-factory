import { createServerClient, getD1 } from '@/seed/db/client';
import type { Campaign, CampaignMetric, CampaignStatus } from '@/components/stitch/screens/campaigns/campaigns-page-types';

interface D1CampaignRow {
  id: string;
  title?: string | null;
  topic?: string | null;
  status?: string | null;
  progress?: number | null;
  created_at?: string | null;
}

interface RoiGroupRow {
  entity_id: string;
  revenue_cents: number | null;
  conversions: number | null;
}

interface ClickGroupRow {
  campaign_id: string;
  click_count: number | null;
}

interface CampaignAggregateMetrics {
  revenueCents: number;
  conversions: number;
  clicks: number;
}

function mapDbStatus(raw?: string | null): CampaignStatus {
  if (raw === 'completed' || raw === 'done') return 'done';
  if (raw === 'paused' || raw === 'failed') return 'paused';
  if (raw === 'running' || raw === 'active' || raw === 'live') return 'live';
  return 'draft';
}

function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '-';
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(value));
}

function formatCompactCurrency(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return '-';
  const usd = cents / 100;
  if (usd >= 1_000_000) {
    return `$${(usd / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (usd >= 1_000) {
    return `$${(usd / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  if (Number.isInteger(usd) || usd >= 10) {
    return `$${Math.round(usd)}`;
  }
  return `$${usd.toFixed(2).replace(/\.00$/, '')}`;
}

function buildCampaignMetrics(agg?: CampaignAggregateMetrics): CampaignMetric {
  if (!agg) return { views: '-', revenue: '-', ctr: '-' };
  const views = agg.clicks > 0 ? formatCompactCount(agg.clicks) : '-';
  const revenue = agg.revenueCents > 0 ? formatCompactCurrency(agg.revenueCents) : '-';
  const ctr =
    agg.clicks > 0 && agg.conversions > 0
      ? `${((agg.conversions / agg.clicks) * 100).toFixed(1).replace(/\.0$/, '')}%`
      : '-';
  return {
    views,
    revenue,
    ctr,
    ...(agg.conversions > 0 ? { conversions: agg.conversions } : {}),
  };
}

async function loadD1CampaignMetrics(
  userId: string,
  campaignIds: readonly string[],
): Promise<Map<string, CampaignAggregateMetrics>> {
  const result = new Map<string, CampaignAggregateMetrics>();
  if (!userId.trim() || campaignIds.length === 0) return result;

  let d1: D1Database | null = null;
  try {
    d1 = await getD1();
  } catch {
    return result;
  }
  if (!d1 || typeof d1.prepare !== 'function') return result;

  const placeholders = campaignIds.map(() => '?').join(', ');

  try {
    const roiRes = await d1
      .prepare(
        `SELECT
           entity_id,
           COALESCE(SUM(revenue_cents), 0) AS revenue_cents,
           COALESCE(SUM(CASE WHEN revenue_cents > 0 THEN 1 ELSE 0 END), 0) AS conversions
         FROM roi_records
         WHERE workspace_id = ? AND entity_id IN (${placeholders})
         GROUP BY entity_id`,
      )
      .bind(userId, ...campaignIds)
      .all<RoiGroupRow>();

    for (const row of roiRes.results ?? []) {
      const existing = result.get(row.entity_id) ?? { revenueCents: 0, conversions: 0, clicks: 0 };
      existing.revenueCents = Number(row.revenue_cents ?? 0);
      existing.conversions = Number(row.conversions ?? 0);
      result.set(row.entity_id, existing);
    }
  } catch {
    // Graceful fallback when roi_records is unavailable
  }

  try {
    const clickRes = await d1
      .prepare(
        `SELECT
           campaign_id,
           COUNT(*) AS click_count
         FROM affiliate_clicks
         WHERE user_id = ? AND campaign_id IN (${placeholders})
         GROUP BY campaign_id`,
      )
      .bind(userId, ...campaignIds)
      .all<ClickGroupRow>();

    for (const row of clickRes.results ?? []) {
      const existing = result.get(row.campaign_id) ?? { revenueCents: 0, conversions: 0, clicks: 0 };
      existing.clicks = Number(row.click_count ?? 0);
      result.set(row.campaign_id, existing);
    }
  } catch {
    // Graceful fallback when affiliate_clicks is unavailable
  }

  return result;
}

export async function loadUserCampaigns(userId: string): Promise<Campaign[]> {
  try {
    const db = createServerClient();
    const { data } = await db
      .from('campaigns')
      .select('id, title, topic, status, progress, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    const rows = (data as D1CampaignRow[] | null) ?? [];
    const campaignIds = rows.map((r) => r.id).filter((id): id is string => Boolean(id));
    const metricsByCampaign = await loadD1CampaignMetrics(userId, campaignIds);

    return rows.map((r) => {
      const status = mapDbStatus(r.status);
      const progress = typeof r.progress === 'number' ? r.progress : status === 'done' ? 100 : 15;
      return {
        id: r.id,
        title: r.title || r.topic || 'Untitled Campaign',
        status,
        channel: r.topic || 'Faceless YouTube',
        channels: ['youtube', 'tiktok'],
        thumbnail: null,
        metrics: buildCampaignMetrics(metricsByCampaign.get(r.id)),
        progress,
        progressLabel: 'Campaign Progress',
        lastPublished: r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Just now',
        action: status === 'draft' ? 'Continue Draft' : 'View Details',
        actionLabel: status === 'draft' ? 'continueDraft' : 'viewDetails',
      };
    });
  } catch {
    return [];
  }
}

export async function deleteUserCampaign(
  userId: string,
  campaignId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const db = createServerClient();
    await db
      .from('campaigns')
      .delete()
      .eq('id', campaignId)
      .eq('user_id', userId);
    return { success: true };
  } catch {
    return { success: false, error: 'Failed to delete campaign' };
  }
}
