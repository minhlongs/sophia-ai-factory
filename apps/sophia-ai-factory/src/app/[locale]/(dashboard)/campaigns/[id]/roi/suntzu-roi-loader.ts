/**
 * Sun Tzu Campaign Fallback & Tracking Link Attribution Loader for Campaign ROI Page.
 *
 * Resolves `agent_campaign_approvals` + `affiliate_execution_runs` rows and
 * `/api/track/<id>` click counts from `tracking_links` / `tracking_clicks`,
 * strictly scoped to the user's authorized tenant IDs (`user.id` + `org_members`).
 */

import type { createServerClient } from '@/seed/db/client';
import type {
  U27LinkAttributionRow,
  U27Locale,
} from '@/components/stitch/v2/u27/u27-contract';
import {
  extractHistoryTitle,
  safeParseHistoryJson,
} from '@/tree/video/history/workspace-video-history-types';

type D1Client = ReturnType<typeof createServerClient>;

export interface RoiCampaignRow {
  id: string;
  title: string | null;
  topic: string | null;
  status: string | null;
  progress: number | null;
  created_at: string | null;
}

interface SunTzuApprovalJoinRow {
  approval_id?: unknown;
  campaign_id?: unknown;
  niche?: unknown;
  approval_status?: unknown;
  payload_json?: unknown;
  dispatch_json?: unknown;
  created_at?: unknown;
  run_state?: unknown;
}

interface TrackingLinkClickRow {
  id?: unknown;
  destination_url?: unknown;
  clicks?: unknown;
}

interface OrgMemberRow {
  org_id?: unknown;
}

export async function resolveRoiTenantScopes(
  d1: D1Client,
  userId: string,
  workspaceId: string,
): Promise<string[]> {
  const scopes = new Set<string>();
  if (userId.trim()) scopes.add(userId.trim());
  if (workspaceId.trim()) scopes.add(workspaceId.trim());

  try {
    const res = await d1
      .prepare('SELECT org_id FROM org_members WHERE user_id = ?')
      .bind(userId)
      .all<OrgMemberRow>();
    for (const row of res.results ?? []) {
      if (typeof row.org_id === 'string' && row.org_id.trim().length > 0) {
        scopes.add(row.org_id.trim());
      }
    }
  } catch {
    // Graceful fallback to [userId, workspaceId] when org_members is unavailable.
  }

  return Array.from(scopes);
}

function toIsoTimestamp(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const ms = raw < 1_000_000_000_000 ? raw * 1000 : raw;
    return new Date(ms).toISOString();
  }
  return null;
}

function resolveNonEmptyId(row: SunTzuApprovalJoinRow | null): string | null {
  if (!row) return null;
  if (typeof row.campaign_id === 'string' && row.campaign_id.trim().length > 0) {
    return row.campaign_id.trim();
  }
  if (typeof row.approval_id === 'string' && row.approval_id.trim().length > 0) {
    return row.approval_id.trim();
  }
  return null;
}

function mapSunTzuRoiStatus(
  approvalStatus: string | null,
  runState: string | null,
): { status: string; progress: number } {
  if (runState === 'failed' || runState === 'blocked' || runState === 'cancelled') {
    return { status: 'failed', progress: 50 };
  }
  if (runState === 'published' || runState === 'rendered') {
    return { status: 'completed', progress: 100 };
  }
  if (runState === 'render_queued' || runState === 'publish_queued') {
    return { status: 'running', progress: 60 };
  }
  if (
    approvalStatus === 'rejected' ||
    approvalStatus === 'revoked' ||
    approvalStatus === 'aborted_by_kill_switch'
  ) {
    return { status: 'failed', progress: 50 };
  }
  if (approvalStatus === 'executed' && !runState) {
    return { status: 'completed', progress: 100 };
  }
  if (approvalStatus === 'approved') {
    return { status: 'running', progress: 60 };
  }
  return { status: 'draft', progress: 25 };
}

export async function loadSunTzuCampaignForRoi(
  d1: D1Client,
  tenantScopes: readonly string[],
  campaignId: string,
): Promise<RoiCampaignRow | null> {
  if (tenantScopes.length === 0 || !campaignId.trim()) return null;

  const placeholders = tenantScopes.map(() => '?').join(', ');

  try {
    const row = await d1
      .prepare(
        `SELECT
           ap.id AS approval_id,
           ap.campaign_id,
           ap.niche,
           ap.status AS approval_status,
           ap.payload_json,
           ap.dispatch_json,
           ap.created_at,
           r.state AS run_state
         FROM agent_campaign_approvals ap
         LEFT JOIN affiliate_execution_runs r
           ON r.tenant_id = ap.tenant_id
          AND (r.approval_id = ap.id OR r.campaign_id = ap.campaign_id)
         WHERE ap.tenant_id IN (${placeholders})
           AND (ap.campaign_id = ? OR ap.id = ?)
         ORDER BY ap.created_at DESC, COALESCE(r.updated_at, 0) DESC
         LIMIT 1`,
      )
      .bind(...tenantScopes, campaignId, campaignId)
      .first<SunTzuApprovalJoinRow>();

    const resolvedId = resolveNonEmptyId(row);
    if (!row || !resolvedId) return null;

    const niche = typeof row.niche === 'string' ? row.niche : null;
    const payload = safeParseHistoryJson(
      typeof row.payload_json === 'string' ? row.payload_json : null,
    );
    const dispatch = safeParseHistoryJson(
      typeof row.dispatch_json === 'string' ? row.dispatch_json : null,
    );
    const { status, progress } = mapSunTzuRoiStatus(
      typeof row.approval_status === 'string' ? row.approval_status : null,
      typeof row.run_state === 'string' ? row.run_state : null,
    );

    return {
      id: resolvedId,
      title: extractHistoryTitle(resolvedId, niche, payload, dispatch),
      topic: niche,
      status,
      progress,
      created_at: toIsoTimestamp(row.created_at),
    };
  } catch {
    return null;
  }
}

export async function loadSunTzuTrackingLinks(params: {
  d1: D1Client;
  tenantScopes: readonly string[];
  campaignId: string;
  fallbackTitle: string | null;
  locale: U27Locale;
}): Promise<U27LinkAttributionRow[]> {
  if (params.tenantScopes.length === 0 || !params.campaignId.trim()) return [];

  const placeholders = params.tenantScopes.map(() => '?').join(', ');

  try {
    const res = await params.d1
      .prepare(
        `SELECT
           tl.id,
           tl.destination_url,
           (SELECT COUNT(*) FROM tracking_clicks tc WHERE tc.link_id = tl.id) AS clicks
         FROM tracking_links tl
         WHERE tl.tenant_id IN (${placeholders})
           AND tl.campaign_id = ?
         ORDER BY tl.created_at DESC
         LIMIT 50`,
      )
      .bind(...params.tenantScopes, params.campaignId)
      .all<TrackingLinkClickRow>();

    const fallbackName =
      params.fallbackTitle ||
      (params.locale === 'vi' ? 'Liên kết chiến dịch' : 'Campaign Link');

    return (res.results ?? [])
      .filter(
        (row): row is { id: string; destination_url: string; clicks?: unknown } =>
          typeof row.id === 'string' &&
          row.id.trim().length > 0 &&
          typeof row.destination_url === 'string' &&
          row.destination_url.trim().length > 0,
      )
      .map((row) => {
        const clicks = Number(row.clicks ?? 0);
        const safeClicks = Number.isFinite(clicks) && clicks > 0 ? clicks : 0;
        return {
          id: row.id,
          name: fallbackName,
          code: row.id,
          targetUrl: row.destination_url,
          routingEndpoint: `/api/track/${row.id}`,
          clicks: safeClicks,
          conversions: 0,
          conversionRatePct: 0,
          pendingUsd: 0,
          settledUsd: 0,
          status: safeClicks > 0 ? 'live' : 'dormant',
        };
      });
  } catch {
    return [];
  }
}
