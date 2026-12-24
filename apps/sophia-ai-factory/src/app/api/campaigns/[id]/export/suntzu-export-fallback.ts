/**
 * Sun Tzu Campaign Script Export Fallback Helper
 *
 * Looks up Sun Tzu campaigns in `agent_campaign_approvals` + `affiliate_execution_runs`
 * + `affiliate_media_artifacts` strictly scoped to the user's authorized tenant IDs.
 */

import { resolveAuthorizedTenantIds } from '@/tree/video/history/workspace-video-history-reader';
import {
  extractHistoryTitle,
  extractPlayableHttpsUrl,
  pickHistoryString,
  safeParseHistoryJson,
} from '@/tree/video/history/workspace-video-history-types';

export interface SunTzuExportCampaign {
  id: string;
  user_id: string;
  title: string;
  status: 'completed';
  script_content: Record<string, unknown>;
  video_url: string | null;
}

export type SunTzuExportResolution =
  | { kind: 'not_found' }
  | { kind: 'not_completed' }
  | { kind: 'no_script' }
  | { kind: 'ok'; campaign: SunTzuExportCampaign };

interface SunTzuExportRow {
  approval_id?: unknown;
  campaign_id?: unknown;
  niche?: unknown;
  approval_status?: unknown;
  payload_json?: unknown;
  dispatch_json?: unknown;
  run_state?: unknown;
  storage_key?: unknown;
  duration_sec?: unknown;
}

function resolveNonEmptyExportId(row: SunTzuExportRow | null): string | null {
  if (!row) return null;
  if (typeof row.campaign_id === 'string' && row.campaign_id.trim().length > 0) {
    return row.campaign_id.trim();
  }
  if (typeof row.approval_id === 'string' && row.approval_id.trim().length > 0) {
    return row.approval_id.trim();
  }
  return null;
}

function isExportableCompleted(row: SunTzuExportRow): boolean {
  const approvalStatus =
    typeof row.approval_status === 'string' ? row.approval_status : null;
  const runState = typeof row.run_state === 'string' ? row.run_state : null;
  const hasArtifactStorage =
    typeof row.storage_key === 'string' && row.storage_key.trim().length > 0;

  if (runState === 'failed' || runState === 'blocked' || runState === 'cancelled') {
    return false;
  }
  if (runState === 'rendered' || runState === 'published' || hasArtifactStorage) {
    return true;
  }
  if (runState) {
    return false;
  }
  return approvalStatus === 'executed';
}

function buildSunTzuExportCampaign(
  resolvedId: string,
  row: SunTzuExportRow,
  userId: string,
  payload: Record<string, unknown> | null,
  dispatch: Record<string, unknown> | null,
  scriptBody: string,
): SunTzuExportCampaign {
  const niche = typeof row.niche === 'string' ? row.niche : null;
  const title = extractHistoryTitle(resolvedId, niche, payload, dispatch);
  const totalDuration =
    typeof row.duration_sec === 'number' &&
    Number.isFinite(row.duration_sec) &&
    row.duration_sec > 0
      ? row.duration_sec
      : 30;
  const affiliateTargetUrl =
    pickHistoryString(payload, ['affiliateTargetUrl']) ??
    pickHistoryString(dispatch, ['trackedUrl', 'affiliateTargetUrl']) ??
    '';
  const disclosureText =
    pickHistoryString(payload, ['disclosureText']) ??
    pickHistoryString(dispatch, ['disclosureText']) ??
    '';
  const visualDescription = niche
    ? `Sun Tzu Affiliate Video (${niche})`
    : 'Sun Tzu Affiliate Video';

  const script: Record<string, unknown> = {
    title,
    total_duration: totalDuration,
    affiliate_target_url: affiliateTargetUrl,
    disclosure_text: disclosureText,
    scenes: [
      {
        scene_number: 1,
        visual_description: visualDescription,
        narration: scriptBody,
        duration_estimate: totalDuration,
      },
    ],
  };

  return {
    id: resolvedId,
    user_id: userId,
    title,
    status: 'completed',
    script_content: script,
    video_url: extractPlayableHttpsUrl(
      typeof row.storage_key === 'string' ? row.storage_key : null,
    ),
  };
}

export async function loadSunTzuCampaignExport(
  d1: D1Database | null | undefined,
  userId: string,
  campaignId: string,
): Promise<SunTzuExportResolution> {
  if (!d1 || typeof d1.prepare !== 'function' || !userId.trim() || !campaignId.trim()) {
    return { kind: 'not_found' };
  }

  const tenantIds = await resolveAuthorizedTenantIds(d1, userId);
  if (tenantIds.length === 0) {
    return { kind: 'not_found' };
  }

  const placeholders = tenantIds.map(() => '?').join(', ');

  let row: SunTzuExportRow | null = null;
  try {
    row = await d1
      .prepare(
        `SELECT
           ap.id AS approval_id,
           ap.campaign_id,
           ap.niche,
           ap.status AS approval_status,
           ap.payload_json,
           ap.dispatch_json,
           r.state AS run_state,
           a.storage_key,
           a.duration_sec
         FROM agent_campaign_approvals ap
         LEFT JOIN affiliate_execution_runs r
           ON r.tenant_id = ap.tenant_id
          AND (r.approval_id = ap.id OR r.campaign_id = ap.campaign_id)
         LEFT JOIN affiliate_media_artifacts a
           ON a.tenant_id = r.tenant_id AND a.run_id = r.id
         WHERE ap.tenant_id IN (${placeholders})
           AND (ap.campaign_id = ? OR ap.id = ?)
         ORDER BY ap.created_at DESC,
                  CASE WHEN a.storage_key LIKE 'https://%' THEN 1 ELSE 0 END DESC,
                  COALESCE(a.verified_at, r.updated_at, 0) DESC
         LIMIT 1`,
      )
      .bind(...tenantIds, campaignId, campaignId)
      .first<SunTzuExportRow>();
  } catch {
    return { kind: 'not_found' };
  }

  const resolvedId = resolveNonEmptyExportId(row);
  if (!row || !resolvedId) {
    return { kind: 'not_found' };
  }

  if (!isExportableCompleted(row)) {
    return { kind: 'not_completed' };
  }

  const payload = safeParseHistoryJson(
    typeof row.payload_json === 'string' ? row.payload_json : null,
  );
  const dispatch = safeParseHistoryJson(
    typeof row.dispatch_json === 'string' ? row.dispatch_json : null,
  );
  const scriptBody =
    pickHistoryString(dispatch, ['lockedScriptBody', 'scriptBody']) ??
    pickHistoryString(payload, ['scriptBody', 'lockedScriptBody']);

  if (!scriptBody) {
    return { kind: 'no_script' };
  }

  return {
    kind: 'ok',
    campaign: buildSunTzuExportCampaign(resolvedId, row, userId, payload, dispatch, scriptBody),
  };
}
