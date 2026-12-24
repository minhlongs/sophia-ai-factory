/**
 * @file pipeline-autonomous-events.ts
 * @description Inngest event contracts for autonomous campaigns and multi-track video pipelines.
 * @layer seed
 */

import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import type {
  ChannelIntentType,
  FunnelFriction,
  TrendDirection,
  VideoRenderTier,
} from '@/seed/strategy/mieu-toan-types';

/** Compact serializable SaaS Proof Card persisted across Phase 1 -> Phase 2 approval handoff. */
export interface ScriptProofCard {
  readonly title: string;
  readonly pricingTier?: string;
  readonly proofBullets: readonly string[];
  readonly ogImageUrl?: string;
  readonly liveScreenshotUrl?: string;
  readonly demoVideoUrls?: readonly string[];
  readonly featureImageUrls?: readonly string[];
}

export type CreativeMissionMultiTrackRequestedData = {
  missionId: string;
  userId: string;
  workspaceId: string;
  topic?: string;
  estimatedScenes?: number;
  durationSeconds?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  estimatedCostCents?: number;
};

export type AutonomousVideoPipelineRequestedEvent = {
  data: {
    campaignId: string;
    niche: "saas_global" | "crypto_global";
    productName: string;
    productUrl: string;
    productDescription: string;
    targetDurationSeconds?: number;
    affiliateBaseUrl: string;
    affiliateCode?: string;
    jurisdiction?: string;
    targetPlatforms?: ("youtube_shorts" | "tiktok" | "instagram_reels")[];
  };
};

export type NicheVideoCampaignRequestedEvent = {
  data: {
    campaignId?: string;
    userId: string;
    /** Server-resolved workspace id. Jobs without it are blocked before spend. */
    tenantId?: string;
    /** Identity of the verified offer; facts/CTA must come from this offer. */
    offerId?: string;
    /** Set by the server only after offer terms + jurisdiction were verified. */
    termsVerified?: boolean;
    approvalId?: string;
    /** SHA-256 of the approved payload as stored in D1 (not self-asserted). */
    approvalHash?: string;
    maxRenderCostCents?: number;
    targetAccount?: string;
    idempotencyKey?: string;
    niche: "saas_global" | "crypto_global";
    blueprintId: string;
    productName: string;
    productUrl: string;
    targetAudience?: string;
    jurisdiction?: string;
    draftMode?: boolean;
    affiliateCode?: string;
    subId?: string | null;
    vanityCoupon?: string | null;
    locale?: "en" | "vi";
    videoLanguage?: GlobalVideoLocale;
    commissionUsd?: number;
    payback90dCommissionUsd?: number;
    estimatedVideoCostUsd?: number;
    renderMode?: SaasRenderMode;
    channelIntent?: ChannelIntentType;
    ctr?: number;
    conversionRate?: number;
    refundRate?: number;
    trendDirection?: TrendDirection;
    funnelFriction?: FunnelFriction;
    renderTier?: VideoRenderTier;
    isMockOffer?: boolean;
    hasByokCap?: boolean;
    personaId?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
    lockedWinningHook?: string | null;
    lockedScriptBody?: string;
    proofCard?: ScriptProofCard | null;
    brollScreenR2Key?: string | null;
    brollMode?: 'standard_4beat' | 'motion_pro_i2v';
    heygenMode?: 'avatar_iv' | 'hyperframes_agent';
    talkingHeadMode?: 'auto_heygen' | 'fal_3key_economy';
    enableMmaudioFoley?: boolean;
  };
};

export type ExecutionRenderRequestedEvent = {
  data: {
    /** Server-resolved workspace id. Must match the run's tenant. */
    tenantId: string;
    /** affiliate_execution_runs id in state `render_queued`. */
    runId: string;
  };
};

export type ExecutionPublishRequestedEvent = {
  data: {
    /** Server-resolved workspace id. Must match the run's tenant. */
    tenantId: string;
    /** affiliate_execution_runs id in state `rendered`. */
    runId: string;
  };
};

export type AutonomousCampaignScalingRequestedEvent = {
  data: {
    tenantId: string;
    /** When true (default), KILL_PRUNE logs and alerts without mutating campaigns.status. */
    dryRun?: boolean;
    evaluatedMetrics: {
      campaignId: string;
      hookName: string;
      niche: "saas_global" | "crypto_global" | "ecommerce_tiktok";
      impressions: number;
      clicks: number;
      conversions: number;
      totalEarningsCents: number;
      publishedVideosCount: number;
      totalCostCents?: number;
      observedWindowHours?: number;
      scalingPermissionGranted?: boolean;
      trialWindowDays?: number;
      pendingTrialsCount?: number;
    }[];
    /** Verified offer identity per campaign; scaling refuses to spend without it. */
    offersByCampaign?: Record<string, {
      offerId: string;
      operatorUserId: string;
      productName: string;
      productUrl: string;
      niche: "saas_global" | "crypto_global";
      jurisdiction: string;
      locale: "en" | "vi";
      approvalId: string;
      approvalHash: string;
      termsVerified: boolean;
      maxRenderCostCents: number;
      commissionUsd?: number;
      channelIntent?: ChannelIntentType;
    }>;
  };
};

export type VideoMultiTrackPipelineRequestedEvent = {
  data: {
    pipelineId: string;
    userId: string;
    topic: string;
    targetDurationSeconds?: number;
    aspectRatio?: '16:9' | '9:16' | '1:1';
    language?: 'en' | 'vi';
    voiceId?: string;
    platforms?: ('YOUTUBE_SHORTS' | 'TIKTOK' | 'INSTAGRAM_REELS')[];
  };
};
