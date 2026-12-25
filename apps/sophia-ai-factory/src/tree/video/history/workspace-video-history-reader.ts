/**
 * Workspace-Scoped Sun Tzu Video & Execution Run History Reader
 *
 * Read-only D1 query helper that resolves all authorized tenant scopes for a
 * user (`[userId, ...orgIdsFromOrgMembers]`) fail-closed and reads unified
 * `affiliate_execution_runs` + `affiliate_media_artifacts` + `agent_campaign_approvals`.
 *
 * Layer: tree/video/history (Domain Logic — imports `@/seed/*` only)
 * @module tree/video/history/workspace-video-history-reader
 */

import {
  deriveDisplayStatus,
  extractHistoryTitle,
  extractPlayableHttpsUrl,
  isMissingTableError,
  pickHistoryString,
  safeParseHistoryJson,
  type ApprovalExecutionEnrichment,
  type WorkspaceVideoDisplayStatus,
  type WorkspaceVideoHistoryItem,
} from './workspace-video-history-types';

export {
  deriveDisplayStatus,
  extractPlayableHttpsUrl,
  type ApprovalExecutionEnrichment,
  type WorkspaceVideoDisplayStatus,
  type WorkspaceVideoHistoryItem,
};

interface OrgMemberRow {
  org_id?: string | null;
}

interface JoinedHistoryRow {
  run_id: string;
  tenant_id: string;
  campaign_id: string;
  approval_id: string | null;
  state: string;
  failure_reason: string | null;
  created_at: number;
  updated_at: number;
  artifact_id: string | null;
  storage_key: string | null;
  duration_sec: number | null;
  byte_size: number | null;
  verified_at: number | null;
  niche: string | null;
  jurisdiction: string | null;
  payload_json: string | null;
  dispatch_json: string | null;
}

interface ApprovalEnrichRow {
  approval_id: string | null;
  run_id: string;
  state: string;
  failure_reason: string | null;
  updated_at: number;
  artifact_id: string | null;
  storage_key: string | null;
  duration_sec: number | null;
  byte_size: number | null;
  verified_at: number | null;
}

function mapJoinedRowToItem(row: JoinedHistoryRow, videoUrl: string | null): WorkspaceVideoHistoryItem {
  const payload = safeParseHistoryJson(row.payload_json);
  const dispatch = safeParseHistoryJson(row.dispatch_json);
  const affiliateTargetUrl =
    pickHistoryString(payload, ['affiliateTargetUrl']) ??
    pickHistoryString(dispatch, ['trackedUrl', 'affiliateTargetUrl']);
  const originSource: 'zai_cli' | 'niche_studio' =
    dispatch?.originSource === 'zai_cli' ? 'zai_cli' : 'niche_studio';

  return {
    runId: row.run_id,
    tenantId: row.tenant_id,
    campaignId: row.campaign_id,
    approvalId: row.approval_id ?? null,
    title: extractHistoryTitle(row.campaign_id, row.niche, payload, dispatch),
    niche: row.niche ?? null,
    jurisdiction: row.jurisdiction ?? null,
    affiliateTargetUrl,
    state: row.state,
    displayStatus: deriveDisplayStatus(row.state, Boolean(videoUrl || row.artifact_id)),
    failureReason: row.failure_reason ?? null,
    artifactId: row.artifact_id ?? null,
    videoUrl,
    durationSec: typeof row.duration_sec === 'number' ? row.duration_sec : null,
    byteSize: typeof row.byte_size === 'number' ? row.byte_size : null,
    verifiedAtMs: typeof row.verified_at === 'number' ? row.verified_at : null,
    createdAtMs: Number(row.created_at) || Date.now(),
    updatedAtMs: Number(row.updated_at) || Date.now(),
    originSource,
  };
}

function buildArtifactFromEnrichRow(row: ApprovalEnrichRow, videoUrl: string | null) {
  if (!videoUrl || !row.artifact_id) return null;
  return {
    artifactId: row.artifact_id,
    videoUrl,
    durationSec: typeof row.duration_sec === 'number' ? row.duration_sec : null,
    byteSize: typeof row.byte_size === 'number' ? row.byte_size : null,
    verifiedAt: Number(row.verified_at) || 0,
  };
}

function applyEnrichRow(
  map: Map<string, ApprovalExecutionEnrichment>,
  row: ApprovalEnrichRow,
): void {
  const approvalId = row.approval_id;
  if (!approvalId) return;

  const videoUrl = extractPlayableHttpsUrl(row.storage_key);
  const artifact = buildArtifactFromEnrichRow(row, videoUrl);
  const existing = map.get(approvalId);

  if (!existing) {
    map.set(approvalId, {
      latestRun: {
        runId: row.run_id,
        state: row.state,
        displayStatus: deriveDisplayStatus(row.state, Boolean(videoUrl || row.artifact_id)),
        failureReason: row.failure_reason ?? null,
        updatedAt: Number(row.updated_at) || 0,
      },
      artifact,
    });
    return;
  }
  if (!existing.artifact && artifact) {
    existing.artifact = artifact;
  }
}

/** Resolves all authorized tenant keys for a user strictly from `userId` and `org_members`. */
export async function resolveAuthorizedTenantIds(
  d1: D1Database | null | undefined,
  userId: string,
): Promise<string[]> {
  const trimmedUser = userId.trim();
  if (!trimmedUser) return [];

  const scopes = new Set<string>([trimmedUser]);
  if (!d1 || typeof d1.prepare !== 'function') return Array.from(scopes);

  try {
    const memberRes = await d1
      .prepare('SELECT org_id FROM org_members WHERE user_id = ?')
      .bind(trimmedUser)
      .all<OrgMemberRow>();

    for (const row of memberRes.results ?? []) {
      if (typeof row.org_id === 'string' && row.org_id.trim().length > 0) {
        scopes.add(row.org_id.trim());
      }
    }
  } catch (err) {
    if (!isMissingTableError(err)) {
      // Fail-closed to userId-only scope on unexpected query failure
    }
  }

  return Array.from(scopes);
}

/** Reads unified Sun Tzu execution runs & verified MP4 artifacts for the user's authorized tenants. */
export async function readWorkspaceVideoHistory(
  d1: D1Database | null | undefined,
  userId: string,
  options: { limit?: number; onlyWithVideo?: boolean } = {},
): Promise<WorkspaceVideoHistoryItem[]> {
  if (!d1 || typeof d1.prepare !== 'function' || !userId.trim()) return [];

  const tenantIds = await resolveAuthorizedTenantIds(d1, userId);
  if (tenantIds.length === 0) return [];

  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const placeholders = tenantIds.map(() => '?').join(', ');
  const artifactFilter = options.onlyWithVideo
    ? `AND a.id IS NOT NULL AND a.storage_key LIKE 'https://%'`
    : '';

  try {
    const res = await d1
      .prepare(
        `SELECT r.id AS run_id, r.tenant_id, r.campaign_id, r.approval_id, r.state,
                r.failure_reason, r.created_at, r.updated_at,
                a.id AS artifact_id, a.storage_key, a.duration_sec, a.byte_size, a.verified_at,
                ap.niche, ap.jurisdiction, ap.payload_json, ap.dispatch_json
         FROM affiliate_execution_runs r
         LEFT JOIN affiliate_media_artifacts a
           ON a.tenant_id = r.tenant_id AND a.run_id = r.id
         LEFT JOIN agent_campaign_approvals ap
           ON ap.tenant_id = r.tenant_id AND ap.id = r.approval_id
         WHERE r.tenant_id IN (${placeholders}) ${artifactFilter}
         ORDER BY COALESCE(a.verified_at, r.updated_at) DESC
         LIMIT ?`,
      )
      .bind(...tenantIds, limit * 2)
      .all<JoinedHistoryRow>();

    const seenRunIds = new Set<string>();
    const items: WorkspaceVideoHistoryItem[] = [];

    for (const row of res.results ?? []) {
      if (seenRunIds.has(row.run_id)) continue;
      const videoUrl = extractPlayableHttpsUrl(row.storage_key);
      if (options.onlyWithVideo && !videoUrl) continue;

      seenRunIds.add(row.run_id);
      items.push(mapJoinedRowToItem(row, videoUrl));
      if (items.length >= limit) break;
    }

    return items;
  } catch {
    return [];
  }
}

/** Loads latest execution run + playable MP4 artifact keyed by `approval_id` for authorized tenants. */
export async function loadApprovalExecutionEnrichments(
  d1: D1Database | null | undefined,
  tenantIds: readonly string[],
  approvalIds: readonly string[],
): Promise<Map<string, ApprovalExecutionEnrichment>> {
  const map = new Map<string, ApprovalExecutionEnrichment>();
  if (!d1 || typeof d1.prepare !== 'function' || tenantIds.length === 0 || approvalIds.length === 0) {
    return map;
  }

  const tenantPlaceholders = tenantIds.map(() => '?').join(', ');
  const approvalPlaceholders = approvalIds.map(() => '?').join(', ');

  try {
    const res = await d1
      .prepare(
        `SELECT r.approval_id, r.id AS run_id, r.state, r.failure_reason, r.updated_at,
                a.id AS artifact_id, a.storage_key, a.duration_sec, a.byte_size, a.verified_at
         FROM affiliate_execution_runs r
         LEFT JOIN affiliate_media_artifacts a
           ON a.tenant_id = r.tenant_id AND a.run_id = r.id
         WHERE r.tenant_id IN (${tenantPlaceholders})
           AND r.approval_id IN (${approvalPlaceholders})
         ORDER BY COALESCE(a.verified_at, r.updated_at) DESC`,
      )
      .bind(...tenantIds, ...approvalIds)
      .all<ApprovalEnrichRow>();

    for (const row of res.results ?? []) {
      applyEnrichRow(map, row);
    }

    return map;
  } catch {
    return map;
  }
}
