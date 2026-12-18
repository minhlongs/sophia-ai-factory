/**
 * Shared types and row mappers for CEO Campaign Approvals (`agent_campaign_approvals`)
 *
 * Layer: tree/affiliate/approval (Domain Logic)
 * @module tree/affiliate/approval/campaign-approval-repo-types
 */

import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import type { CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import type { ChannelIntentType } from '@/seed/strategy/mieu-toan-types';
import type {
  ApprovalStatus,
  StoredCampaignApproval,
} from './campaign-approval-guard';

/** Default approval lifetime: 7 days from draft creation. */
export const APPROVAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Dispatch context persisted at draft time. On approval the server rebuilds
 * the gate continuation event from THIS (never from client input) and re-verifies
 * offer terms before sending.
 */
export interface ApprovalDispatchContext {
  userId: string;
  offerId?: string;
  maxRenderCostCents?: number;
  targetAccount?: string;
  idempotencyKey?: string;
  niche: 'crypto_global' | 'saas_global' | 'ecommerce_vn';
  blueprintId: string;
  productName: string;
  productUrl: string;
  targetAudience?: string;
  jurisdiction?: string;
  affiliateCode?: string;
  subId?: string | null;
  vanityCoupon?: string | null;
  locale?: 'en' | 'vi';
  /** Creator-declared estimated commission in USD for percentage-based offers. */
  estimatedCommissionUsd?: number;
  /** Creator-declared product price in USD used with percentage commission terms. */
  productPriceUsd?: number;
  /** Canonical `/api/track/{id}` URL minted at dispatch so approval hash stays deterministic. */
  trackedUrl?: string;
  /** YouTube privacy status for publish worker (defaults to 'public' once approved). */
  privacyStatus?: 'public' | 'unlisted' | 'private';
  /** Optional KOL persona ID bound to this campaign for strict custom avatar rendering. */
  personaId?: string;
  /** Target video aspect ratio (defaults to '9:16' in execution render worker). */
  aspectRatio?: '9:16' | '16:9' | '1:1';
  /** Render mode selected at Phase 1 dispatch (e.g. 'TIER_1_5_HYBRID_20_80'). */
  renderMode?: SaasRenderMode;
  /** 90-day payback commission in USD computed from recurring SaaS offer terms. */
  payback90dCommissionUsd?: number;
  /** Estimated BYOK video render cost in USD for Miếu Toán ROI evaluation. */
  estimatedVideoCostUsd?: number;
  /** Channel intent classification for Miếu Toán & Hư Thực routing. */
  channelIntent?: ChannelIntentType;
  /**
   * Exact winning hook string locked during Phase 1 synthesis, or `null` when none
   * was selected. Reused in Phase 2 so `approvalPayloadHash` remains deterministic
   * even if `persona_hook_vault` mutates before CEO approval.
   */
  lockedWinningHook?: string | null;
  /** Compact SaaS Proof Card extracted during Phase 1 for deterministic Phase 2 synthesis. */
  proofCard?: ScriptProofCard | null;
  /** Optional R2 key or safe https:// URL for pre-recorded SaaS B-Roll screen capture. */
  brollScreenR2Key?: string | null;
}

export interface CreateCampaignApprovalInput {
  id?: string;
  tenantId: string;
  campaignId: string;
  niche: 'crypto_global' | 'saas_global' | 'ecommerce_vn';
  jurisdiction: string;
  payload: CampaignApprovalPayload;
  /** Required for drafts; the continuation cannot be rebuilt without it. */
  dispatch?: ApprovalDispatchContext;
  status?: 'pending_ceo' | 'approved';
  approvedBy?: string | null;
  expiresAtMs?: number | null;
  nowMs?: number;
  /** When true (default), a pending row with the same hash is reused instead of duplicated. */
  dedupePending?: boolean;
}

export interface ApprovalRow {
  id: string;
  tenant_id: string;
  campaign_id: string;
  niche: string;
  jurisdiction: string;
  approval_payload_hash: string;
  estimated_render_cost_cents: number;
  status: ApprovalStatus;
  approved_by: string | null;
  approved_at: number | null;
  payload_json: string | null;
  dispatch_json: string | null;
  expires_at: number | null;
  revoked_by: string | null;
  revoked_at: number | null;
  executed_at: number | null;
  rejection_reason: string | null;
  created_at: number;
}

export function toStored(row: ApprovalRow): StoredCampaignApproval {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    campaignId: row.campaign_id,
    niche: row.niche,
    jurisdiction: row.jurisdiction,
    status: row.status,
    approvalPayloadHash: row.approval_payload_hash,
    approvedBy: row.approved_by,
    approvedAtMs: row.approved_at,
    payloadJson: row.payload_json,
    dispatchJson: row.dispatch_json,
    expiresAtMs: row.expires_at,
    revokedBy: row.revoked_by,
    revokedAtMs: row.revoked_at,
    executedAtMs: row.executed_at,
    rejectionReason: row.rejection_reason,
    createdAtMs: row.created_at,
  };
}

export const SELECT_COLUMNS = `id, tenant_id, campaign_id, niche, jurisdiction, approval_payload_hash,
  estimated_render_cost_cents, status, approved_by, approved_at, payload_json, dispatch_json,
  expires_at, revoked_by, revoked_at, executed_at, rejection_reason, created_at`;

export type CreateApprovalResult = StoredCampaignApproval & { deduplicated?: boolean };

export interface ListApprovalsOptions {
  status?: ApprovalStatus;
  limit?: number;
  offset?: number;
}

export interface ResolveApprovalInput {
  tenantId: string;
  approvalId: string;
  operatorId: string;
  reason?: string;
  nowMs?: number;
}

export type ApprovalResolveErrorCode =
  | 'APPROVAL_NOT_FOUND'
  | 'APPROVAL_STATE_CONFLICT'
  | 'APPROVAL_EXPIRED'
  | 'APPROVAL_PERSIST_FAILED';

export interface VerifyEnforceOptions {
  /** When set, verify THIS row instead of the latest row for the campaign. */
  approvalId?: string;
  nowMs?: number;
}

export type { ApprovalStatus, StoredCampaignApproval };
