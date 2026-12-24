'use client';

import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

export type CampaignApprovalStatus =
  | 'pending_ceo'
  | 'approved'
  | 'rejected'
  | 'revoked'
  | 'expired'
  | 'invalidated_by_mutation'
  | 'executed'
  | 'aborted_by_kill_switch';

export interface CampaignApprovalItem {
  id: string;
  campaignId: string;
  niche: string | null;
  jurisdiction: string | null;
  status: CampaignApprovalStatus;
  approvalPayloadHash: string;
  approvedBy: string | null;
  approvedAt: number | null;
  expiresAt: number | null;
  revokedBy: string | null;
  revokedAt: number | null;
  executedAt: number | null;
  rejectionReason: string | null;
  createdAt: number | null;
  payload: {
    scriptBody?: string;
    affiliateTargetUrl?: string;
    jurisdiction?: string;
    disclosureText?: string;
    maxRenderCostCents?: number;
    targetAccount?: string;
  } | null;
  latestRun?: {
    runId: string;
    state: string;
    displayStatus?: string;
    failureReason: string | null;
    updatedAt: number;
  } | null;
  artifact?: {
    artifactId: string;
    videoUrl: string;
    durationSec: number | null;
    byteSize: number | null;
    verifiedAt: number;
  } | null;
  wordTimings?: Array<{ word: string; startSec: number; endSec: number }>;
  realUiScreenshots?: string[];
}

export type CampaignApprovalAction = 'approve' | 'reject' | 'revoke' | 'resume';

export async function fetchCampaignApprovals(workspaceId: string): Promise<CampaignApprovalItem[]> {
  const params = new URLSearchParams({ workspaceId, limit: '50', offset: '0' });
  const res = await fetch(`/api/campaign-approvals?${params.toString()}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error((body.error as string) || `HTTP ${res.status}`);
  }
  const data = (await res.json()) as { approvals: CampaignApprovalItem[] };
  return data.approvals;
}

export interface CampaignApprovalActionResult {
  status: string;
  continuation?: string;
  continuationCode?: string;
  details?: string;
  resumed?: boolean;
}

export interface CampaignApprovalApiError extends Error {
  httpStatus?: number;
  code?: string;
}

export function isApprovalStateConflict(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as Partial<CampaignApprovalApiError>;
  return candidate.httpStatus === 409 || candidate.code === 'APPROVAL_STATE_CONFLICT';
}

export async function submitCampaignApprovalAction(
  approvalId: string,
  action: CampaignApprovalAction,
  reason?: string,
): Promise<CampaignApprovalActionResult> {
  const res = await fetch(`/api/campaign-approvals/${approvalId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
    credentials: 'include',
    body: JSON.stringify({ action, reason }),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err: CampaignApprovalApiError = new Error(
      (body.error as string) || (body.details as string) || `HTTP ${res.status}`,
    );
    err.httpStatus = res.status;
    if (typeof body.code === 'string') {
      err.code = body.code;
    }
    throw err;
  }
  return {
    status: body.status as string,
    continuation: body.continuation as string | undefined,
    continuationCode: body.continuationCode as string | undefined,
    details: body.details as string | undefined,
    resumed: body.resumed as boolean | undefined,
  };
}

export async function tickCampaignApprovals(workspaceId: string): Promise<void> {
  await fetch('/api/campaign-approvals/tick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
    credentials: 'include',
    body: JSON.stringify({ workspaceId }),
  });
}
