/**
 * GET /api/campaign-approvals
 * List CEO campaign approvals for workspaces the user belongs to,
 * enriched with latest Sun Tzu execution run & playable MP4 artifact.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getUserWorkspaceIds } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { toError } from '@/seed/utils/to-error';
import { logger } from '@/seed/utils/logger-utility';
import {
  listTenantApprovals,
  type ApprovalStatus,
  type StoredCampaignApproval,
} from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  loadApprovalExecutionEnrichments,
} from '@/tree/video/history/workspace-video-history-reader';

const VALID_STATUSES: ApprovalStatus[] = [
  'pending_ceo',
  'approved',
  'rejected',
  'revoked',
  'expired',
  'invalidated_by_mutation',
  'executed',
  'aborted_by_kill_switch',
];

type TenantResolution =
  | { ok: true; tenantIds: string[] }
  | { ok: false; response: NextResponse };

async function resolveApprovalTenants(
  d1: D1Database,
  userId: string,
  requestedWorkspaceId: string,
): Promise<TenantResolution> {
  if (requestedWorkspaceId && requestedWorkspaceId !== userId) {
    try {
      const workspaceIds = await getUserWorkspaceIds(userId, d1);
      if (!workspaceIds.includes(requestedWorkspaceId)) {
        return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
      }
      return { ok: true, tenantIds: [requestedWorkspaceId] };
    } catch (err) {
      logger.error('[api/campaign-approvals] Workspace lookup failed', {
        userId,
        workspaceId: requestedWorkspaceId,
        error: toError(err).message,
      });
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'DATABASE_UNAVAILABLE', message: 'Workspace lookup failed' },
          { status: 503 },
        ),
      };
    }
  }

  const tenantIds = [userId];
  try {
    const orgWorkspaceIds = await getUserWorkspaceIds(userId, d1);
    for (const wid of orgWorkspaceIds) {
      if (wid && !tenantIds.includes(wid)) {
        tenantIds.push(wid);
      }
    }
  } catch (err) {
    if (!requestedWorkspaceId) {
      logger.error('[api/campaign-approvals] Workspace lookup failed', {
        userId,
        error: toError(err).message,
      });
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'DATABASE_UNAVAILABLE', message: 'Workspace lookup failed' },
          { status: 503 },
        ),
      };
    }
  }
  return { ok: true, tenantIds };
}

async function fetchApprovalsAcrossTenants(
  d1: D1Database,
  tenantIds: string[],
  options: { status?: ApprovalStatus; limit: number; offset: number },
): Promise<StoredCampaignApproval[]> {
  if (tenantIds.length === 1) {
    return listTenantApprovals(d1, tenantIds[0]!, options);
  }
  const fetchLimit = Math.min(options.limit + options.offset, 100);
  const perTenantLists = await Promise.all(
    tenantIds.map((tid) =>
      listTenantApprovals(d1, tid, { status: options.status, limit: fetchLimit, offset: 0 }),
    ),
  );
  const seen = new Set<string>();
  return perTenantLists
    .flat()
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
    .slice(options.offset, options.offset + options.limit);
}

export async function GET(request: NextRequest): Promise<Response> {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const requestedWorkspaceId = (request.nextUrl.searchParams.get('workspaceId') ?? '').trim();
    if (!requestedWorkspaceId) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json({ error: 'Database not available' }, { status: 503 });
    }

    const resolved = await resolveApprovalTenants(d1, user.id, requestedWorkspaceId);
    if (!resolved.ok) return resolved.response;

    const statusParam = request.nextUrl.searchParams.get('status');
    const status = statusParam && (VALID_STATUSES as string[]).includes(statusParam)
      ? (statusParam as ApprovalStatus)
      : undefined;
    const rawLimit = Number.parseInt(request.nextUrl.searchParams.get('limit') || '50', 10);
    const rawOffset = Number.parseInt(request.nextUrl.searchParams.get('offset') || '0', 10);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

    const approvals = await fetchApprovalsAcrossTenants(d1, resolved.tenantIds, { status, limit, offset });
    const enrichments = await loadApprovalExecutionEnrichments(
      d1,
      resolved.tenantIds,
      approvals.map((a) => a.id),
    );

    logger.info('[api/campaign-approvals] Listed campaign approvals', {
      userId: user.id,
      workspaceId: requestedWorkspaceId || resolved.tenantIds[0],
      tenantCount: resolved.tenantIds.length,
      count: approvals.length,
    });

    return NextResponse.json({
      approvals: approvals.map((a) => {
        const enrichment = enrichments.get(a.id);
        const finisherMeta = extractFinisherMetaFromDispatch(a.dispatchJson);
        return {
          id: a.id,
          campaignId: a.campaignId,
          niche: a.niche ?? null,
          jurisdiction: a.jurisdiction ?? null,
          status: a.status,
          approvalPayloadHash: a.approvalPayloadHash,
          approvedBy: a.approvedBy,
          approvedAt: a.approvedAtMs,
          expiresAt: a.expiresAtMs ?? null,
          revokedBy: a.revokedBy ?? null,
          revokedAt: a.revokedAtMs ?? null,
          executedAt: a.executedAtMs ?? null,
          rejectionReason: a.rejectionReason ?? null,
          createdAt: a.createdAtMs ?? null,
          payload: safeParseJson(a.payloadJson),
          latestRun: enrichment?.latestRun ?? null,
          artifact: enrichment?.artifact ?? null,
          ...(finisherMeta.wordTimings.length > 0 ? { wordTimings: finisherMeta.wordTimings } : {}),
          ...(finisherMeta.realUiScreenshots.length > 0
            ? { realUiScreenshots: finisherMeta.realUiScreenshots }
            : {}),
        };
      }),
      count: approvals.length,
      limit,
      offset,
    });
  } catch (error) {
    logger.error('[api/campaign-approvals] GET failed', {
      error: toError(error).message,
    });
    return NextResponse.json(
      { error: 'Failed to list campaign approvals', details: toError(error).message },
      { status: 500 },
    );
  }
}

function toValidWordTiming(item: unknown): { word: string; startSec: number; endSec: number } | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  const word = typeof rec.word === 'string' ? rec.word.trim() : '';
  const startSec =
    typeof rec.startSec === 'number' && Number.isFinite(rec.startSec) ? rec.startSec : -1;
  const endSec =
    typeof rec.endSec === 'number' && Number.isFinite(rec.endSec) ? rec.endSec : -1;
  return word && startSec >= 0 && endSec >= startSec ? { word, startSec, endSec } : null;
}

function parseWordTimingsArray(
  raw: unknown,
): Array<{ word: string; startSec: number; endSec: number }> {
  if (!Array.isArray(raw)) return [];
  const wordTimings: Array<{ word: string; startSec: number; endSec: number }> = [];
  for (const item of raw) {
    const valid = toValidWordTiming(item);
    if (valid) wordTimings.push(valid);
    if (wordTimings.length >= 240) break;
  }
  return wordTimings;
}

function parseRealUiScreenshots(parsed: Record<string, unknown>): string[] {
  const candidates: unknown[] = [];
  if (Array.isArray(parsed.realUiScreenshots)) candidates.push(...parsed.realUiScreenshots);
  const proofCard =
    parsed.proofCard && typeof parsed.proofCard === 'object'
      ? (parsed.proofCard as Record<string, unknown>)
      : null;
  if (proofCard) {
    candidates.push(proofCard.liveScreenshotUrl);
    if (Array.isArray(proofCard.featureImageUrls)) candidates.push(...proofCard.featureImageUrls);
    candidates.push(proofCard.ogImageUrl);
  }
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const c of candidates) {
    if (typeof c !== 'string') continue;
    const trimmed = c.trim();
    if (!isSafePublicHttpsUrl(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    urls.push(trimmed);
    if (urls.length >= 6) break;
  }
  return urls;
}

function extractFinisherMetaFromDispatch(raw: string | null | undefined): {
  wordTimings: Array<{ word: string; startSec: number; endSec: number }>;
  realUiScreenshots: string[];
} {
  const parsed = safeParseJson(raw);
  if (!parsed) return { wordTimings: [], realUiScreenshots: [] };
  return {
    wordTimings: parseWordTimingsArray(parsed.wordTimings),
    realUiScreenshots: parseRealUiScreenshots(parsed),
  };
}

function safeParseJson(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}
