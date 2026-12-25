/**
 * Types and Pure Mappers for Workspace-Scoped Sun Tzu Video History
 *
 * Layer: tree/video/history (Domain Logic — pure helpers)
 * @module tree/video/history/workspace-video-history-types
 */

export type WorkspaceVideoDisplayStatus =
  | 'rendered_pending_publish'
  | 'published'
  | 'rendered'
  | 'render_queued'
  | 'publish_queued'
  | 'blocked'
  | 'failed'
  | 'approval_pending'
  | 'draft'
  | 'cancelled';

export interface WorkspaceVideoHistoryItem {
  runId: string;
  tenantId: string;
  campaignId: string;
  approvalId: string | null;
  title: string;
  niche: string | null;
  jurisdiction: string | null;
  affiliateTargetUrl: string | null;
  state: string;
  displayStatus: WorkspaceVideoDisplayStatus;
  failureReason: string | null;
  artifactId: string | null;
  videoUrl: string | null;
  durationSec: number | null;
  byteSize: number | null;
  verifiedAtMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
  originSource?: 'zai_cli' | 'niche_studio';
}

export interface ApprovalExecutionEnrichment {
  latestRun: {
    runId: string;
    state: string;
    displayStatus: WorkspaceVideoDisplayStatus;
    failureReason: string | null;
    updatedAt: number;
  } | null;
  artifact: {
    artifactId: string;
    videoUrl: string;
    durationSec: number | null;
    byteSize: number | null;
    verifiedAt: number;
  } | null;
}

export function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('no such table') || msg.includes('no such column');
}

export function safeParseHistoryJson(
  raw: string | null | undefined,
): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function extractPlayableHttpsUrl(storageKey: string | null | undefined): string | null {
  if (typeof storageKey !== 'string') return null;
  const trimmed = storageKey.trim();
  return trimmed.startsWith('https://') ? trimmed : null;
}

export function deriveDisplayStatus(
  state: string,
  hasArtifact: boolean,
): WorkspaceVideoDisplayStatus {
  if (state === 'published') return 'published';
  if (hasArtifact && state === 'blocked') return 'rendered_pending_publish';
  if (hasArtifact && (state === 'rendered' || state === 'publish_queued')) {
    return state === 'publish_queued' ? 'publish_queued' : 'rendered';
  }
  switch (state) {
    case 'rendered':
    case 'render_queued':
    case 'publish_queued':
    case 'blocked':
    case 'failed':
    case 'approval_pending':
    case 'draft':
    case 'cancelled':
      return state;
    default:
      return hasArtifact ? 'rendered' : 'draft';
  }
}

export function pickHistoryString(
  obj: Record<string, unknown> | null,
  keys: readonly string[],
): string | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

export function extractHistoryTitle(
  campaignId: string,
  niche: string | null,
  payload: Record<string, unknown> | null,
  dispatch: Record<string, unknown> | null,
): string {
  const explicit =
    pickHistoryString(dispatch, ['productName', 'title', 'topic', 'campaignTitle']) ??
    pickHistoryString(payload, ['productName', 'title', 'topic', 'campaignTitle']);
  if (explicit) return explicit;

  const scriptBody = pickHistoryString(payload, ['scriptBody']);
  if (scriptBody) {
    const firstLine = scriptBody.split('\n')[0]?.trim() ?? '';
    if (firstLine.length > 0) {
      return firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine;
    }
  }

  return niche ? `${niche} (${campaignId})` : campaignId;
}
