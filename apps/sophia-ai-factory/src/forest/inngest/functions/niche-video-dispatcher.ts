/**
 * Niche Video Dispatcher — canonical render-queue producer.
 *
 * Produces a DRAFT (`DRAFT_PENDING_CEO_APPROVAL`) at $0.00 whenever `approvalId`
 * is absent, or a RENDER QUEUE ENTRY (`RENDER_QUEUED`) after verifying the
 * approved D1 row, Kill Switch, and cumulative pilot budget reservation.
 *
 * Layer: forest (reusable infrastructure orchestrator)
 * @module forest/inngest/functions/niche-video-dispatcher
 */

import { DEFAULT_MAX_RENDER_COST_CENTS } from '@/seed/config/affiliate-budget-defaults';
import { getD1 } from '@/seed/db/client';
import {
  RENDER_MODE_ESTIMATED_COST_USD,
  type SaasRenderMode,
} from '@/seed/finance/saas-payback-math';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import type { UgcAudioCue } from '@/seed/ai/elevenlabs-ugc-helpers';
import { inngest } from '@/seed/inngest/client';
import type { DurableStepAdapter } from '@/seed/workflows/durable-workflow-types';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';
import {
  type ChannelIntentType,
  type FunnelFriction,
  type MieuToanEvaluation,
  type TrendDirection,
  type VideoRenderTier,
} from '@/seed/strategy/mieu-toan-types';
import { logger } from '@/seed/utils/logger-utility';
import { record as recordTelemetryMetric } from '@/seed/observability/telemetry/metrics';
import {
  queryBoundedPendingTrialsCount,
  queryCanonicalCampaignClicks,
} from '@/tree/roi/campaign-roi-metrics';
import {
  evaluateCapitalTier,
  TIER_1_5_HYBRID_MAX_COST_USD,
} from '@/tree/strategy/capital-ladder';
import {
  evaluateStopLoss,
  type StopLossDecision,
} from '@/tree/strategy/cuu-bien-stop-loss';
import { routeChannelStrategy } from '@/tree/strategy/hu-thuc-channel-router';
import { evaluateMieuToan } from '@/tree/strategy/mieu-toan-evaluator';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { resolveLockedCampaignSpeakerGender } from '@/tree/audience/persona-gender-resolver';
import {
  resolvePersonaHookDirectiveForCampaign,
  seedPersonaHookBestEffort,
} from '@/tree/strategy/persona-hook-selector';
import { loadPersonaProfileById } from '@/tree/video/persona/persona-reader';
import {
  createNicheVideoCampaignPlan,
  type NicheVideoCampaignPlan,
} from '@/tree/video/blueprints/niche-video-service';
import {
  composeNicheRenderManifest,
  extractHybridARollScript,
  generateNicheCampaignVoiceover,
  generateSceneVisualAssets,
  synthesizeNicheScript,
} from '@/tree/video/render';
import { sanitizeCommercialNarrationAndCta } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: R2 voiceover render asset upload
import { stageCustomerMediaBytes } from '@/land/video/storage/byok-media-staging';
import { isTenantScopedBrollAssetRef } from '@/forest/actions/niche-video-action-helpers';
import {
  buildApprovalPayload,
  persistCeoApprovalDraftStep,
  verifySideEffectGateStep,
  type NicheVideoDispatchData,
} from './niche-video-dispatcher-approval-steps';
import {
  buildVoiceoverFailureResponse,
  persistRenderQueuedRunStep,
  releaseFailedVoiceoverRunStep,
} from './niche-video-dispatcher-render-steps';
import {
  collectProofCardUiScreenshots,
  mergeCombinedWordTimings,
  resolveScriptForDispatch,
  type CompactWordTiming,
} from './niche-video-dispatcher-deai-helpers';

export type { NicheVideoDispatchData } from './niche-video-dispatcher-approval-steps';

export interface NicheVideoMieuToanDispatchData extends NicheVideoDispatchData {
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
}

interface MieuToanBlockResult {
  readonly reason: 'MIEU_TOAN_ROI_VETO' | 'MIEU_TOAN_PROBE_REQUIRED';
  readonly evaluation: MieuToanEvaluation;
}

function readPositiveFinite(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function readNonNegativeFinite(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function buildMissingEconomicsBlock(evaluation: MieuToanEvaluation): MieuToanBlockResult {
  return {
    reason: 'MIEU_TOAN_PROBE_REQUIRED',
    evaluation: {
      ...evaluation,
      maxAllowedTier: 'TIER_1_FREE',
      vetoReasons: Array.from(new Set([...evaluation.vetoReasons, 'MISSING_OFFER_ECONOMICS'])),
      summaryVi:
        'THIẾU DỮ LIỆU KINH TẾ OFFER: Tier 2 yêu cầu hoa hồng và chi phí đã xác minh — chỉ cho phép chạy thử Tier 1.',
      summaryEn:
        'MISSING OFFER ECONOMICS: Tier 2 requires verified commission and cost — restrict to Tier 1 probe first.',
    },
  };
}

function evaluateFailClosedMieuToanGate(
  data: NicheVideoMieuToanDispatchData,
): MieuToanBlockResult | null {
  const renderTier: VideoRenderTier =
    data.renderTier === 'TIER_1_FREE' ? 'TIER_1_FREE' : 'TIER_2_HEYGEN';
  const maxRenderCostCents = readPositiveFinite(data.maxRenderCostCents);
  const hasByokCap = maxRenderCostCents !== undefined || data.hasByokCap === true;
  const validCommissionUsd = readPositiveFinite(data.commissionUsd);
  const validPayback90dUsd = readPositiveFinite(data.payback90dCommissionUsd);
  const validCostUsd =
    readNonNegativeFinite(data.estimatedVideoCostUsd) ??
    (maxRenderCostCents !== undefined ? maxRenderCostCents / 100 : undefined);

  const evaluation = evaluateMieuToan({
    offerId: data.offerId,
    isMockOffer: data.isMockOffer,
    commissionUsd: validCommissionUsd ?? 0,
    payback90dCommissionUsd: validPayback90dUsd,
    estimatedVideoCostUsd: validCostUsd ?? Number.NaN,
    renderMode: data.renderMode,
    channelIntent: data.channelIntent ?? 'PROBLEM_AWARE',
    ctr: data.ctr,
    conversionRate: data.conversionRate,
    refundRate: data.refundRate,
    trendDirection: data.trendDirection,
    funnelFriction: data.funnelFriction,
    renderTier,
    hasByokCap,
  });

  if (evaluation.vetoReasons.includes('MOCK_OFFER_FORBIDDEN')) {
    logger.warn('nicheVideoDispatcher: Miếu Toán ROI gate vetoed mock offer', {
      offerId: data.offerId, score: evaluation.score, vetoReasons: evaluation.vetoReasons,
    });
    return { reason: 'MIEU_TOAN_ROI_VETO', evaluation };
  }

  if (validCommissionUsd === undefined || validCostUsd === undefined) {
    if (renderTier !== 'TIER_2_HEYGEN') return null;
    logger.warn('nicheVideoDispatcher: Miếu Toán blocked Tier 2 render due to missing offer economics', {
      offerId: data.offerId, hasCommission: validCommissionUsd !== undefined, hasCost: validCostUsd !== undefined,
    });
    return buildMissingEconomicsBlock(evaluation);
  }

  if (evaluation.verdict === 'RED_VETO') {
    logger.warn('nicheVideoDispatcher: Miếu Toán ROI gate vetoed render', {
      offerId: data.offerId, score: evaluation.score, vetoReasons: evaluation.vetoReasons,
      breakEvenViews: evaluation.metrics.breakEvenViews,
    });
    return { reason: 'MIEU_TOAN_ROI_VETO', evaluation };
  }

  if (evaluation.verdict === 'YELLOW_PROBE_ONLY' && renderTier === 'TIER_2_HEYGEN') {
    logger.warn('nicheVideoDispatcher: Miếu Toán requires Tier 1 probe before Tier 2 render', {
      offerId: data.offerId, score: evaluation.score, breakEvenViews: evaluation.metrics.breakEvenViews,
    });
    return { reason: 'MIEU_TOAN_PROBE_REQUIRED', evaluation };
  }

  return null;
}

interface StopLossRoiAggregateRow {
  total_cost_cents: number | null;
  conversion_count: number | null;
  render_run_count: number | null;
}

export const STOP_LOSS_D1_FAIL_OPEN_METRIC = 'strategy.cuu_bien_stop_loss.d1_fail_open';

function recordStopLossD1FailOpen(params: {
  tenantId: string;
  campaignId: string;
  phase: 'd1_unavailable' | 'roi_lookup' | 'clicks_lookup';
  errorMessage: string;
}): void {
  try {
    recordTelemetryMetric(STOP_LOSS_D1_FAIL_OPEN_METRIC, 0, true, {
      method: 'D1',
      status: 503,
    });
  } catch {
    // Telemetry must never break fail-open execution
  }
  logger.warn('nicheVideoDispatcher: Cửu Biến stop-loss D1 fail-open triggered', {
    event: 'stop_loss_d1_fail_open',
    metric: STOP_LOSS_D1_FAIL_OPEN_METRIC,
    failOpen: true,
    phase: params.phase,
    tenantId: params.tenantId,
    campaignId: params.campaignId,
    error: params.errorMessage,
  });
}

async function countCampaignClicksForStopLoss(
  db: D1Database,
  params: { tenantId: string; userId: string; campaignId: string },
): Promise<number | null> {
  let trackingFailed = false;
  let affiliateFailed = false;

  const clickCount = await queryCanonicalCampaignClicks(db, params.tenantId, params.campaignId, {
    legacyUserIds: [params.userId, params.tenantId],
    onLookupError: (source, err) => {
      if (source === 'tracking_clicks') trackingFailed = true;
      else affiliateFailed = true;
      recordStopLossD1FailOpen({
        tenantId: params.tenantId,
        campaignId: params.campaignId,
        phase: 'clicks_lookup',
        errorMessage: `${source}: ${err instanceof Error ? err.message : String(err)}`,
      });
    },
  });

  return trackingFailed && affiliateFailed ? null : clickCount;
}

async function evaluateCuuBienStopLossForCampaign(params: {
  tenantId: string;
  userId: string;
  campaignId: string;
  commissionUsd?: number;
}): Promise<StopLossDecision | null> {
  const db = await getD1();
  if (!db) {
    recordStopLossD1FailOpen({
      tenantId: params.tenantId,
      campaignId: params.campaignId,
      phase: 'd1_unavailable',
      errorMessage: 'D1 binding unavailable',
    });
    return null;
  }

  try {
    const roiRow = await db
      .prepare(
        `SELECT
           COALESCE(SUM(cost_cents), 0) AS total_cost_cents,
           COALESCE(SUM(CASE WHEN revenue_cents > 0 THEN 1 ELSE 0 END), 0) AS conversion_count,
           COALESCE(SUM(CASE WHEN cost_cents > 0 THEN 1 ELSE 0 END), 0) AS render_run_count
         FROM roi_records
         WHERE workspace_id = ? AND entity_id = ?`,
      )
      .bind(params.tenantId, params.campaignId)
      .first<StopLossRoiAggregateRow>();

    const totalCostCents = Math.max(0, Number(roiRow?.total_cost_cents ?? 0));
    const conversionCount = Math.max(0, Number(roiRow?.conversion_count ?? 0));
    const renderRunCount = Math.max(0, Number(roiRow?.render_run_count ?? 0));

    // Only enforce stop-loss once real spend or render history exists for this campaign.
    if (totalCostCents === 0 && renderRunCount === 0) {
      return null;
    }

    const clickCount = await countCampaignClicksForStopLoss(db, params);

    const decision = evaluateStopLoss({
      consecutiveZeroClickVideos: clickCount === 0 ? renderRunCount : 0,
      consecutiveSuppressedVideos: 0,
      totalByokSpendUsd: totalCostCents / 100,
      commissionUsd:
        typeof params.commissionUsd === 'number' &&
        Number.isFinite(params.commissionUsd) &&
        params.commissionUsd > 0
          ? params.commissionUsd
          : 0,
      conversions: conversionCount,
    });

    if (decision.shouldPause) {
      logger.warn('nicheVideoDispatcher: Cửu Biến stop-loss paused campaign render', {
        tenantId: params.tenantId,
        campaignId: params.campaignId,
        status: decision.status,
        reason: decision.reason,
        totalByokSpendUsd: totalCostCents / 100,
        spendCapUsd: decision.spendCapUsd,
        renderRunCount,
        clickCount,
        conversionCount,
      });
      return decision;
    }
    return null;
  } catch (err) {
    recordStopLossD1FailOpen({
      tenantId: params.tenantId,
      campaignId: params.campaignId,
      phase: 'roi_lookup',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

function requiresCeoApprovalGate(
  data: NicheVideoMieuToanDispatchData,
  plan: NicheVideoCampaignPlan,
): boolean {
  return (
    !data.approvalId ||
    plan.requiresCeoApproval ||
    !plan.compliance.isAllowed ||
    data.termsVerified !== true
  );
}

function resolveStableCampaignId(data: NicheVideoDispatchData, tenantId: string, fallbackPlanId: string): string {
  if (data.campaignId) return data.campaignId;
  if (!data.idempotencyKey) return fallbackPlanId;
  return data.idempotencyKey.startsWith(`${tenantId}:`)
    ? data.idempotencyKey.slice(tenantId.length + 1)
    : data.idempotencyKey;
}

async function evaluateCapitalLadderForCampaign(
  data: NicheVideoMieuToanDispatchData,
  tenantId: string,
  stableCampaignId: string,
) {
  let probeVideosIn72h = 0;
  let clicks72h = 0;
  let trialLeads = 0;
  let conversions = 0;
  try {
    const db = await getD1();
    if (db && tenantId && stableCampaignId) {
      const cutoffMs = Date.now() - 72 * 3_600_000;
      const [roiRow, canonicalClicks72h, boundedTrials] = await Promise.all([
        db
          .prepare(
            `SELECT
               COALESCE(SUM(CASE WHEN id LIKE 'roi_render_%' AND recorded_at >= ? THEN 1 ELSE 0 END), 0) AS render_count,
               COALESCE(SUM(CASE WHEN revenue_cents > 0 AND id NOT LIKE 'roi_renew_%' THEN 1 ELSE 0 END), 0) AS conv_count
             FROM roi_records
             WHERE workspace_id = ? AND entity_type = 'campaign' AND entity_id = ?`,
          )
          .bind(cutoffMs, tenantId, stableCampaignId)
          .first<{ render_count?: number | null; conv_count?: number | null }>()
          .catch(() => null),
        queryCanonicalCampaignClicks(db, tenantId, stableCampaignId, {
          cutoffMs,
          legacyUserIds: [data.userId, tenantId],
        }).catch(() => 0),
        queryBoundedPendingTrialsCount(db, tenantId, stableCampaignId).catch(() => 0),
      ]);
      probeVideosIn72h = Number(roiRow?.render_count ?? 0);
      conversions = Number(roiRow?.conv_count ?? 0);
      clicks72h = canonicalClicks72h;
      trialLeads = boundedTrials;
    }
  } catch {
    // Best-effort D1 lookup; defaults to 0 on unavailable tables in unit tests
  }

  return evaluateCapitalTier({
    currentTier: data.renderMode === 'TIER_1_5_HYBRID_20_80' ? 'TIER_1_5_HYBRID_20_80' : 'TIER_1_PROBE',
    scoutPassed: true,
    probeVideosIn72h,
    clicks72h,
    trialLeads,
    conversions,
    preferHybrid: data.niche === 'saas_global' && data.renderMode === 'TIER_1_5_HYBRID_20_80',
  });
}

const MOTION_PRO_HYBRID_MAX_COST_CENTS = DEFAULT_MAX_RENDER_COST_CENTS;

export function buildTierScopedDispatchData(
  data: NicheVideoMieuToanDispatchData,
  effectiveRenderTier: VideoRenderTier,
  recommendedTier: string,
): NicheVideoDispatchData {
  if (effectiveRenderTier === 'TIER_1_FREE') {
    return { ...data, maxRenderCostCents: 0 };
  }
  const isHybridTier =
    data.renderMode === 'TIER_1_5_HYBRID_20_80' || recommendedTier === 'TIER_1_5_HYBRID_20_80';
  if (!isHybridTier) return data;
  if (data.brollMode === 'motion_pro_i2v') {
    const approvedCapCents =
      typeof data.maxRenderCostCents === 'number' && Number.isFinite(data.maxRenderCostCents)
        ? data.maxRenderCostCents
        : MOTION_PRO_HYBRID_MAX_COST_CENTS;
    return {
      ...data,
      maxRenderCostCents: Math.min(approvedCapCents, MOTION_PRO_HYBRID_MAX_COST_CENTS),
    };
  }
  const hybridCapCents = Math.round(TIER_1_5_HYBRID_MAX_COST_USD * 100);
  const estimatedCents =
    typeof data.estimatedVideoCostUsd === 'number' &&
    Number.isFinite(data.estimatedVideoCostUsd) &&
    data.estimatedVideoCostUsd >= 0
      ? Math.round(data.estimatedVideoCostUsd * 100)
      : Math.round(RENDER_MODE_ESTIMATED_COST_USD.TIER_1_5_HYBRID_20_80 * 100);
  const hybridTargetCents = Math.min(estimatedCents, hybridCapCents);
  return {
    ...data,
    maxRenderCostCents: Math.min(data.maxRenderCostCents ?? hybridTargetCents, hybridTargetCents),
  };
}

async function loadPersonaProfileBestEffort(
  tenantId: string,
  personaId?: string,
) {
  if (!tenantId || !personaId) return null;
  try {
    const db = await getD1();
    if (!db) return null;
    return await loadPersonaProfileById(db, tenantId, personaId);
  } catch {
    return null;
  }
}

function buildStageSummaryForPlan(
  data: NicheVideoMieuToanDispatchData,
  plan: NicheVideoCampaignPlan,
) {
  const targetStrategy =
    data.channelIntent === 'FEED_COLD_FYP' ? 'FEED_COLD_FYP' : 'SEARCH_HIGH_INTENT';
  const channelDecision = routeChannelStrategy({
    targetStrategy,
    commissionUsd: data.commissionUsd ?? 0,
    payback90dCommissionUsd: data.payback90dCommissionUsd,
    productName: data.productName,
  });
  return {
    planId: plan.planId,
    blueprintId: plan.blueprint.id,
    scenesCount: plan.storyboard.scenes.length,
    durationMs: plan.storyboard.totalDurationMs,
    trackedUrl: plan.trackedUrl,
    isAllowed: plan.compliance.isAllowed,
    jurisdiction: plan.compliance.jurisdiction,
    recommendedChannelStrategy: channelDecision.recommendedStrategy,
    ...(channelDecision.searchIntentTitleTemplates.length > 0
      ? { searchIntentTitleTemplates: channelDecision.searchIntentTitleTemplates }
      : {}),
  };
}

function buildMissingPersonaVoiceResponse(
  displayName: string,
  plan: NicheVideoCampaignPlan,
  script: ReturnType<typeof synthesizeNicheScript>,
) {
  return {
    status: 'BLOCKED' as const,
    state: 'blocked' as const,
    reason: 'PERSONA_VOICE_CLONE_REQUIRED',
    detail: `Production persona "${displayName}" requires a configured ElevenLabs voice clone ID`,
    plan,
    script,
    mediaReady: false,
  };
}

function buildScriptOptionsForDispatch(
  persona: Awaited<ReturnType<typeof loadPersonaProfileBestEffort>>,
  hookDirective: Awaited<ReturnType<typeof selectPersonaHookBestEffort>>,
  renderMode: SaasRenderMode | undefined,
  proofCard?: ScriptProofCard | null,
  vanityCoupon?: string | null,
) {
  return {
    ...(persona
      ? { persona: { displayName: persona.displayName, contrarianThesis: persona.contrarianThesis } }
      : {}),
    ...(hookDirective?.winningHook ? { winningHook: hookDirective.winningHook } : {}),
    ...(proofCard ? { proofCard } : {}),
    ...(vanityCoupon?.trim() ? { vanityCoupon: vanityCoupon.trim() } : {}),
    hybridFormat: renderMode === 'TIER_1_5_HYBRID_20_80' || Boolean(persona),
  };
}

async function selectPersonaHookBestEffort(
  tenantId: string,
  personaId: string | undefined,
  campaignId: string,
) {
  if (!tenantId || !personaId) return null;
  const db = await getD1().catch(() => null);
  return resolvePersonaHookDirectiveForCampaign(db, tenantId, personaId, campaignId);
}

async function seedApprovedPersonaHook(
  tenantId: string,
  personaId: string | undefined,
  campaignId: string,
  hookPattern: string | undefined,
  angleType?: 'winning' | 'contrarian',
): Promise<void> {
  if (!tenantId || !personaId || !hookPattern) return;
  const db = await getD1().catch(() => null);
  await seedPersonaHookBestEffort(db, {
    tenantId,
    personaId,
    campaignId,
    hookPattern,
    ...(angleType ? { angleType } : {}),
  });
}

function buildFinalRunResult(params: {
  run: { id: string; state: string; artifactId?: string | null };
  summary: {
    planId: string;
    blueprintId: string;
    scenesCount: number;
    durationMs: number;
    trackedUrl: string;
    isAllowed: boolean;
    jurisdiction: string;
  };
  plan: NicheVideoCampaignPlan;
  script: ReturnType<typeof synthesizeNicheScript>;
  alreadyAdvanced: boolean;
  voiceover?: Awaited<ReturnType<typeof generateNicheCampaignVoiceover>>;
  manifest?: ReturnType<typeof composeNicheRenderManifest>;
}) {
  const { run, summary, plan, script, alreadyAdvanced, voiceover, manifest } = params;
  const nextAction = (run.state === 'render_queued' ? 'render_worker' : 'review_run') as
    | 'review_run'
    | 'render_worker';
  return {
    status: (alreadyAdvanced ? 'RUN_ALREADY_ADVANCED' : 'RENDER_QUEUED') as
      | 'RUN_ALREADY_ADVANCED'
      | 'RENDER_QUEUED',
    state: run.state,
    runId: run.id,
    summary,
    plan,
    script,
    ...(voiceover ? { voiceover } : {}),
    ...(manifest ? { manifest } : {}),
    manifestIsMedia: false,
    mediaReady: Boolean(run.artifactId),
    artifactId: run.artifactId ?? null,
    nextAction,
  };
}

async function hasTenantFalByokKey(userId: string, tenantId: string): Promise<boolean> {
  const cleanUser = userId.trim();
  const cleanTenant = tenantId.trim();
  const owners = [cleanUser, cleanTenant].filter(
    (v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i,
  );
  for (const owner of owners) {
    try {
      const workspaceScope = owner === cleanUser && cleanTenant ? cleanTenant : undefined;
      const res = await lookupUserApiKey(owner, 'fal-ai', workspaceScope);
      if (res.status === 'FOUND' && res.key.trim().length > 0) {
        return true;
      }
    } catch {
      // Fail closed on store failure so missing voice clone still blocks
    }
  }
  return false;
}

async function generateVoiceoverWithR2Upload(params: {
  planId: string;
  userId: string;
  tenantId: string;
  runId: string;
  narrationText: string;
  productName?: string;
  locale: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
  niche: string;
  mabPreferredGender?: 'male' | 'female';
  voiceId?: string;
  filename?: string;
  ugcMode?: boolean;
  withTimestamps?: boolean;
  hookCue?: UgcAudioCue;
  preferFalTts?: boolean;
}) {
  let uploadedR2Key: string | null = null;
  const filename = params.filename ?? 'voiceover.mp3';
  const result = await generateNicheCampaignVoiceover(
    {
      planId: params.planId,
      userId: params.userId,
      tenantId: params.tenantId,
      narrationText: params.narrationText,
      ...(params.productName ? { productName: params.productName } : {}),
      locale: params.locale,
      ...(params.videoLanguage ? { videoLanguage: params.videoLanguage } : {}),
      niche: params.niche,
      ...(params.mabPreferredGender ? { mabPreferredGender: params.mabPreferredGender } : {}),
      ...(params.voiceId ? { voiceId: params.voiceId } : {}),
      ugcMode: params.ugcMode ?? true,
      withTimestamps: params.withTimestamps ?? true,
      ...(params.hookCue ? { hookCue: params.hookCue } : {}),
      ...(params.preferFalTts ? { preferFalTts: true } : {}),
    },
    params.tenantId && params.runId
      ? {
          uploadToR2: async (audioBytes, mime) => {
            const staged = await stageCustomerMediaBytes({
              userId: params.userId,
              tenantId: params.tenantId,
              runId: params.runId,
              filename,
              bytes: audioBytes,
              contentType: mime || 'audio/mpeg',
            });
            uploadedR2Key = staged.storageKey;
            return staged.url;
          },
        }
      : undefined,
  );
  return { ...result, r2Key: uploadedR2Key };
}

type SingleVoiceoverResult = Awaited<ReturnType<typeof generateVoiceoverWithR2Upload>>;

interface CampaignVoiceoverBundle {
  readonly primary: SingleVoiceoverResult;
  readonly aRoll: SingleVoiceoverResult | null;
}

async function generateCampaignVoiceoverTracks(params: {
  planId: string;
  userId: string;
  tenantId: string;
  runId: string;
  fullNarration: string;
  productName: string;
  vanityCoupon?: string | null;
  locale: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
  niche: string;
  speakerGender?: 'male' | 'female';
  voiceId?: string;
  renderMode: SaasRenderMode | null;
  talkingHeadMode?: 'auto_heygen' | 'fal_3key_economy';
}): Promise<CampaignVoiceoverBundle> {
  const effectiveVideoLanguage: GlobalVideoLocale = params.videoLanguage ?? params.locale;
  // Sanitize spoken TTS text purely for voiceover synthesis so approvalPayloadHash never drifts.
  const sanitized = sanitizeCommercialNarrationAndCta({
    rawScript: params.fullNarration,
    productName: params.productName,
    vanityCoupon: params.vanityCoupon ?? null,
    locale: effectiveVideoLanguage,
  });
  const spokenNarration = sanitized.spokenScript || params.fullNarration;

  const baseParams = {
    planId: params.planId,
    userId: params.userId,
    tenantId: params.tenantId,
    runId: params.runId,
    productName: params.productName,
    locale: params.locale,
    videoLanguage: effectiveVideoLanguage,
    niche: params.niche,
    ...(params.speakerGender ? { mabPreferredGender: params.speakerGender } : {}),
    ...(params.voiceId ? { voiceId: params.voiceId } : {}),
    ...(params.talkingHeadMode === 'fal_3key_economy' && !params.voiceId
      ? { preferFalTts: true }
      : {}),
  };

  const needsSplitHybridTracks =
    params.renderMode === 'TIER_1_5_HYBRID_20_80' ||
    params.talkingHeadMode === 'fal_3key_economy';
  if (!needsSplitHybridTracks) {
    const primary = await generateVoiceoverWithR2Upload({
      ...baseParams,
      narrationText: spokenNarration,
      filename: 'voiceover.mp3',
    });
    return { primary, aRoll: null };
  }

  const extracted = extractHybridARollScript(spokenNarration, { hookOnlyMode: true });
  const aRoll = await generateVoiceoverWithR2Upload({
    ...baseParams,
    narrationText: extracted.hookSegment || spokenNarration,
    filename: 'voiceover-aroll.mp3',
    ugcMode: true,
    hookCue: 'excited',
  });
  if (!aRoll.success || aRoll.provider === 'mock') {
    return { primary: aRoll, aRoll };
  }

  const fallbackBrollCta =
    params.locale === 'vi'
      ? `Khám phá ${params.productName} ngay qua link ưu đãi ghim ở bình luận đầu.`
      : `Explore ${params.productName} via the pinned partner link in the first comment.`;
  const bRollNarration = extracted.bRollScript.trim() || fallbackBrollCta;
  const bRoll = await generateVoiceoverWithR2Upload({
    ...baseParams,
    narrationText: bRollNarration,
    filename: 'voiceover-broll.mp3',
  });
  return { primary: bRoll, aRoll };
}

function isPositiveDuration(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

async function mergeVoiceoverDurationsIntoApprovalDispatch(params: {
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>;
  tenantId: string;
  approvalId: string | null | undefined;
  brollDurationSec?: number;
  arollDurationSec?: number;
  wordTimings?: readonly CompactWordTiming[];
  realUiScreenshots?: readonly string[];
  speakerGender?: 'male' | 'female';
  forceCloudAutoSubtitle?: boolean;
}): Promise<void> {
  const hasBroll = isPositiveDuration(params.brollDurationSec);
  const hasAroll = isPositiveDuration(params.arollDurationSec);
  const hasWordTimings = Boolean(params.wordTimings && params.wordTimings.length > 0);
  const hasRealScreenshots = Boolean(params.realUiScreenshots && params.realUiScreenshots.length > 0);
  const hasSpeakerGender = Boolean(params.speakerGender);
  const hasForceSubtitle = params.forceCloudAutoSubtitle === true;
  if (
    !params.approvalId ||
    (!hasBroll && !hasAroll && !hasWordTimings && !hasRealScreenshots && !hasSpeakerGender && !hasForceSubtitle)
  ) {
    return;
  }
  try {
    const approvalRow = await params.db
      .prepare(
        `SELECT dispatch_json FROM agent_campaign_approvals
          WHERE tenant_id = ? AND id = ? LIMIT 1`,
      )
      .bind(params.tenantId, params.approvalId)
      .first<{ dispatch_json?: string | null }>();
    if (!approvalRow?.dispatch_json) return;
    const parsed = JSON.parse(approvalRow.dispatch_json) as Record<string, unknown>;
    if (hasBroll) parsed.brollDurationSec = params.brollDurationSec;
    if (hasAroll) parsed.arollDurationSec = params.arollDurationSec;
    if (hasWordTimings) parsed.wordTimings = params.wordTimings;
    if (hasRealScreenshots) parsed.realUiScreenshots = params.realUiScreenshots;
    if (hasSpeakerGender) parsed.speakerGender = params.speakerGender;
    if (hasForceSubtitle) parsed.forceCloudAutoSubtitle = true;
    await params.db
      .prepare(
        `UPDATE agent_campaign_approvals
            SET dispatch_json = ?
          WHERE tenant_id = ? AND id = ?`,
      )
      .bind(JSON.stringify(parsed), params.tenantId, params.approvalId)
      .run();
  } catch {
    // Non-fatal: execution-render-worker can still parse MP3 duration directly
  }
}

async function persistVoiceoverAndRenderModeOnRun(params: {
  tenantId: string;
  runId: string;
  approvalId?: string | null;
  r2Key: string | null;
  audioUrl?: string;
  brollDurationSec?: number;
  aRollR2Key?: string | null;
  aRollAudioUrl?: string;
  arollDurationSec?: number;
  brollR2Key?: string | null;
  renderMode: SaasRenderMode | null;
  wordTimings?: readonly CompactWordTiming[];
  realUiScreenshots?: readonly string[];
  speakerGender?: 'male' | 'female';
  forceCloudAutoSubtitle?: boolean;
}): Promise<void> {
  if (!params.runId || !params.tenantId) return;
  const db = await getD1();
  if (!db) return;
  const safeAudioUrl =
    params.audioUrl && params.audioUrl.startsWith('https://') ? params.audioUrl : null;
  const safeARollAudioUrl =
    params.aRollAudioUrl && params.aRollAudioUrl.startsWith('https://')
      ? params.aRollAudioUrl
      : null;
  const safeBrollR2Key =
    params.brollR2Key && isTenantScopedBrollAssetRef(params.brollR2Key, params.tenantId)
      ? params.brollR2Key
      : null;
  try {
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
         SET voiceover_r2_key = COALESCE(?, voiceover_r2_key),
             voiceover_audio_url = COALESCE(?, voiceover_audio_url),
             aroll_voiceover_r2_key = COALESCE(?, aroll_voiceover_r2_key),
             aroll_voiceover_audio_url = COALESCE(?, aroll_voiceover_audio_url),
             broll_r2_key = COALESCE(?, broll_r2_key),
             render_mode = COALESCE(?, render_mode),
             updated_at = unixepoch()
         WHERE id = ? AND tenant_id = ?`,
      )
      .bind(
        params.r2Key,
        safeAudioUrl,
        params.aRollR2Key ?? null,
        safeARollAudioUrl,
        safeBrollR2Key,
        params.renderMode,
        params.runId,
        params.tenantId,
      )
      .run();
  } catch (err) {
    try {
      await db
        .prepare(
          `UPDATE affiliate_execution_runs
           SET voiceover_r2_key = COALESCE(?, voiceover_r2_key),
               voiceover_audio_url = COALESCE(?, voiceover_audio_url),
               render_mode = COALESCE(?, render_mode),
               updated_at = unixepoch()
           WHERE id = ? AND tenant_id = ?`,
        )
        .bind(params.r2Key, safeAudioUrl, params.renderMode, params.runId, params.tenantId)
        .run();
    } catch {
      logger.warn('nicheVideoDispatcher: failed to persist voiceover/render_mode columns', {
        runId: params.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await mergeVoiceoverDurationsIntoApprovalDispatch({
    db,
    tenantId: params.tenantId,
    approvalId: params.approvalId,
    brollDurationSec: params.brollDurationSec,
    arollDurationSec: params.arollDurationSec,
    wordTimings: params.wordTimings,
    realUiScreenshots: params.realUiScreenshots,
    speakerGender: params.speakerGender,
    forceCloudAutoSubtitle: params.forceCloudAutoSubtitle,
  });
}

interface DispatcherStepRunner {
  run: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
}

async function runPreRenderStrategyGates(params: {
  step: DispatcherStepRunner;
  data: NicheVideoMieuToanDispatchData;
  tenantId: string;
  stableCampaignId: string;
  plan: NicheVideoCampaignPlan;
  script: ReturnType<typeof synthesizeNicheScript>;
}) {
  const { step, data, tenantId, stableCampaignId, plan, script } = params;
  const mieuToanBlock = await step.run('evaluate-mieu-toan-roi-gate', async () =>
    evaluateFailClosedMieuToanGate(data),
  );
  if (mieuToanBlock) {
    return {
      ok: false as const,
      response: {
        status: 'BLOCKED' as const, state: 'blocked' as const,
        reason: mieuToanBlock.reason,
        detail: mieuToanBlock.evaluation.summaryEn,
        mieuToan: mieuToanBlock.evaluation, plan, script, mediaReady: false,
      },
    };
  }

  const stopLossBlock = await step.run('evaluate-cuu-bien-stop-loss', async () =>
    evaluateCuuBienStopLossForCampaign({
      tenantId,
      userId: data.userId,
      campaignId: stableCampaignId,
      commissionUsd: data.payback90dCommissionUsd ?? data.commissionUsd ?? data.estimatedCommissionUsd,
    }),
  );
  if (stopLossBlock?.shouldPause) {
    return {
      ok: false as const,
      response: {
        status: 'BLOCKED' as const, state: 'blocked' as const,
        reason: stopLossBlock.status,
        detail: stopLossBlock.reason,
        stopLoss: stopLossBlock, plan, script, mediaReady: false,
      },
    };
  }

  const capitalDecision = await step.run('evaluate-capital-ladder', async () =>
    evaluateCapitalLadderForCampaign(data, tenantId, stableCampaignId),
  );
  if (!capitalDecision.canProduce) {
    return {
      ok: false as const,
      response: {
        status: 'BLOCKED' as const, state: 'blocked' as const,
        reason: capitalDecision.reason,
        detail: `Capital Ladder blocked production (${capitalDecision.recommendedTier})`,
        plan, script, mediaReady: false,
      },
    };
  }

  return { ok: true as const, capitalDecision };
}

async function resolveHookDirectiveForDispatch(params: {
  data: NicheVideoDispatchData;
  tenantId: string;
  personaId?: string;
  stableCampaignId: string;
}) {
  const { data, tenantId, personaId, stableCampaignId } = params;
  // Phase 2 (approved continuation) or explicit Phase 1 lock: reuse the locked
  // hook without re-querying persona_hook_vault so approvalPayloadHash never drifts.
  if (data.approvalId || data.lockedWinningHook !== undefined) {
    return data.lockedWinningHook
      ? {
          mode: 'winning' as const,
          winningHook: data.lockedWinningHook,
          existingPatterns: [] as readonly string[],
        }
      : null;
  }
  return selectPersonaHookBestEffort(tenantId, personaId, stableCampaignId);
}

async function persistVoiceoverBundleAndDispatch(params: {
  step: Pick<DurableStepAdapter, 'run' | 'sendEvent'>;
  data: NicheVideoMieuToanDispatchData;
  tenantId: string;
  stableCampaignId: string;
  plan: NicheVideoCampaignPlan;
  script: ReturnType<typeof synthesizeNicheScript>;
  stageSummary: ReturnType<typeof buildStageSummaryForPlan>;
  persona: Awaited<ReturnType<typeof loadPersonaProfileBestEffort>>;
  hookDirective: Awaited<ReturnType<typeof resolveHookDirectiveForDispatch>>;
  run: { id: string; state: string; approvalId?: string | null; artifactId?: string | null };
  resolvedRenderMode: SaasRenderMode | null;
  effectiveRenderTier: VideoRenderTier;
}) {
  const {
    step, data, tenantId, stableCampaignId, plan, script, stageSummary,
    persona, hookDirective, run, resolvedRenderMode, effectiveRenderTier,
  } = params;

  const speakerGender = resolveLockedCampaignSpeakerGender({
    niche: data.niche,
    personaDisplayName: persona?.displayName,
    personaSlug: persona?.slug,
    personaToneRules: (persona?.toneRules as Record<string, unknown> | undefined) ?? null,
  });

  const voiceoverBundle = await step.run('generate-voiceover', async () =>
    generateCampaignVoiceoverTracks({
      planId: plan.planId, userId: data.userId, tenantId, runId: run.id,
      fullNarration: script.fullNarration, productName: data.productName,
      vanityCoupon: data.vanityCoupon ?? null,
      locale: data.locale ?? 'en',
      ...(data.videoLanguage ? { videoLanguage: data.videoLanguage } : {}),
      niche: data.niche,
      speakerGender,
      renderMode: resolvedRenderMode,
      ...(data.talkingHeadMode ? { talkingHeadMode: data.talkingHeadMode } : {}),
      ...(persona?.elevenlabsVoiceId ? { voiceId: persona.elevenlabsVoiceId } : {}),
    }),
  );
  const voiceover = voiceoverBundle.primary;

  if (!voiceover.success || voiceover.provider === 'mock') {
    const uncertainTts = voiceover.outcomeUncertain === true;
    await step.run('release-failed-voiceover-run', async () =>
      run.id && tenantId
        ? releaseFailedVoiceoverRunStep({
            tenantId, runId: run.id, uncertainTts, voiceoverError: voiceover.error,
          })
        : undefined,
    );
    return buildVoiceoverFailureResponse({
      uncertainTts, errorCode: voiceover.errorCode, errorMsg: voiceover.error,
      runId: run.id, plan, script,
    });
  }

  const combinedWordTimings = mergeCombinedWordTimings({
    aRollTimings: voiceoverBundle.aRoll?.wordTimings,
    aRollDurationSec: voiceoverBundle.aRoll?.durationSec,
    primaryTimings: voiceover.wordTimings,
  });
  const realUiScreenshots = collectProofCardUiScreenshots(data.proofCard);

  await step.run('persist-voiceover-and-render-mode', async () =>
    persistVoiceoverAndRenderModeOnRun({
      tenantId, runId: run.id, approvalId: run.approvalId ?? null,
      r2Key: voiceover.r2Key ?? null, audioUrl: voiceover.audioUrl,
      brollDurationSec: voiceover.durationSec,
      aRollR2Key: voiceoverBundle.aRoll?.r2Key ?? null, aRollAudioUrl: voiceoverBundle.aRoll?.audioUrl,
      arollDurationSec: voiceoverBundle.aRoll?.durationSec,
      brollR2Key: data.brollScreenR2Key ?? null, renderMode: resolvedRenderMode,
      ...(combinedWordTimings.length > 0 ? { wordTimings: combinedWordTimings } : {}),
      ...(realUiScreenshots.length > 0 ? { realUiScreenshots } : {}),
      speakerGender,
      ...(data.talkingHeadMode === 'fal_3key_economy' ? { forceCloudAutoSubtitle: true } : {}),
    }),
  );

  const manifest = await step.run('assemble-render-manifest', async () => {
    const visualResult = generateSceneVisualAssets(plan.planId, script.scenes);
    return composeNicheRenderManifest({ plan, script, visuals: visualResult.assets, voiceover });
  });

  const alreadyAdvanced = run.state !== 'render_queued';
  await step.run('seed-persona-hook-vault', async () =>
    seedApprovedPersonaHook(tenantId, data.personaId, stableCampaignId, script.scenes[0]?.narrationText, hookDirective?.mode),
  );
  if (run.state === 'render_queued' && Boolean(tenantId) && effectiveRenderTier === 'TIER_2_HEYGEN') {
    await step.sendEvent('request-execution-render', {
      name: 'execution.render.requested', data: { tenantId, runId: run.id },
    });
  }
  return buildFinalRunResult({ run, summary: stageSummary, plan, script, alreadyAdvanced, voiceover, manifest });
}

export async function runNicheVideoDispatcherHandler({ event, step }: {
  event: { data: unknown };
  step: Pick<DurableStepAdapter, 'run' | 'sendEvent'>;
}) {
  const data = event.data as NicheVideoMieuToanDispatchData;
  const tenantId = data.tenantId ?? '';
  logger.info('nicheVideoDispatcher: processing campaign request', {
    userId: data.userId, tenantId: tenantId || 'MISSING', niche: data.niche, blueprintId: data.blueprintId,
  });

  const campaignPlanResult = await step.run('evaluate-and-plan', async () => {
    const result = createNicheVideoCampaignPlan({
      niche: data.niche, blueprintId: data.blueprintId, productName: data.productName,
      productUrl: data.productUrl, targetAudience: data.targetAudience, jurisdiction: data.jurisdiction,
      draftMode: data.draftMode, affiliateCode: data.affiliateCode, subId: data.subId,
      vanityCoupon: data.vanityCoupon, locale: data.locale,
      ...(data.trackedUrl ? { trackedUrlOverride: data.trackedUrl } : {}),
    });
    if (!result.ok) {
      logger.warn('nicheVideoDispatcher: campaign plan rejected', { reason: result.error.code, message: result.error.message });
      return { ok: false as const, error: result.error };
    }
    return { ok: true as const, plan: result.value };
  });

  if (!campaignPlanResult.ok) {
    return {
      status: 'REJECTED' as const, state: 'blocked' as const,
      reason: campaignPlanResult.error.code, error: campaignPlanResult.error,
    };
  }

  const plan = campaignPlanResult.plan as NicheVideoCampaignPlan;
  const stableCampaignId = resolveStableCampaignId(data, tenantId, plan.planId);

  const stageSummary = await step.run('stage-video-artifacts', async () =>
    buildStageSummaryForPlan(data, plan),
  );

  const persona = await step.run('load-persona-profile', async () =>
    loadPersonaProfileBestEffort(tenantId, data.personaId),
  );

  const hookDirective = await step.run('select-persona-hook', async () =>
    resolveHookDirectiveForDispatch({ data, tenantId, personaId: persona?.id ?? data.personaId, stableCampaignId }),
  );

  const script = await step.run('synthesize-script', async () =>
    resolveScriptForDispatch({
      plan,
      userId: data.userId,
      tenantId,
      locale: data.locale,
      ...(data.videoLanguage ? { videoLanguage: data.videoLanguage } : {}),
      approvalId: data.approvalId,
      lockedScriptBody: data.lockedScriptBody,
      scriptOptions: buildScriptOptionsForDispatch(
        persona,
        hookDirective,
        data.renderMode,
        data.proofCard,
        data.vanityCoupon,
      ),
    }),
  );
  const approvalPayload = buildApprovalPayload(data, plan, script.fullNarration);
  const currentHash = await computeApprovalPayloadHash(approvalPayload);

  if (requiresCeoApprovalGate(data, plan)) {
    const draftData: NicheVideoDispatchData = {
      ...data,
      lockedWinningHook:
        data.lockedWinningHook !== undefined
          ? data.lockedWinningHook
          : (hookDirective?.winningHook ?? null),
      lockedScriptBody: (data.lockedScriptBody || script.fullNarration).trim(),
    };
    await step.run('persist-ceo-approval-row', async () =>
      persistCeoApprovalDraftStep({ data: draftData, tenantId, stableCampaignId, approvalPayload }),
    );
    return {
      status: 'DRAFT_PENDING_CEO_APPROVAL' as const, state: 'approval_pending' as const,
      summary: { ...stageSummary, requiresCeoApproval: true },
      plan, script, approvalPayloadHash: currentHash, mediaReady: false,
    };
  }

  const gateResult = await step.run('verify-side-effect-gate', async () =>
    verifySideEffectGateStep({ data, tenantId, stableCampaignId, plan, approvalPayload, currentHash }),
  );
  if (!gateResult.ok) {
    return {
      status: 'BLOCKED' as const, state: 'blocked' as const,
      reason: gateResult.reason, plan, script, mediaReady: false,
    };
  }

  const strategyGate = await runPreRenderStrategyGates({
    step: {
      run: <T>(id: string, fn: () => Promise<T>): Promise<T> => step.run(id, fn) as Promise<T>,
    },
    data,
    tenantId,
    stableCampaignId,
    plan,
    script,
  });
  if (!strategyGate.ok) {
    return strategyGate.response;
  }
  const { capitalDecision } = strategyGate;

  const effectiveRenderTier: VideoRenderTier =
    data.renderTier === 'TIER_1_FREE' ? 'TIER_1_FREE' : 'TIER_2_HEYGEN';
  const tierScopedData = buildTierScopedDispatchData(
    data,
    effectiveRenderTier,
    capitalDecision.recommendedTier,
  );

  const queueReservation = await step.run('persist-render-queued-run', async () =>
    persistRenderQueuedRunStep({ data: tierScopedData, tenantId, stableCampaignId, plan }),
  );
  if (!queueReservation.ok || !queueReservation.run) {
    return {
      status: 'BLOCKED' as const, state: 'blocked' as const,
      reason: queueReservation.blockedReason ?? 'RESERVATION_FAILED',
      detail: queueReservation.errorDetail ?? 'Could not persist durable budget reservation',
      plan, script, mediaReady: false,
    };
  }

  const shouldEmitPaidRender = (state: string) =>
    state === 'render_queued' && Boolean(tenantId) && effectiveRenderTier === 'TIER_2_HEYGEN';

  const run = queueReservation.run;
  if (queueReservation.alreadyAdvanced) {
    if (shouldEmitPaidRender(run.state)) {
      await step.sendEvent('request-execution-render', {
        name: 'execution.render.requested', data: { tenantId, runId: run.id },
      });
    }
    return buildFinalRunResult({ run, summary: stageSummary, plan, script, alreadyAdvanced: true });
  }

  if (persona?.productionMode === true && !persona.elevenlabsVoiceId?.trim()) {
    const hasFalVoiceCapability = await step.run('check-fal-tts-voice-capability', async () =>
      hasTenantFalByokKey(data.userId, tenantId),
    );
    if (!hasFalVoiceCapability) {
      await step.run('release-missing-persona-voice-run', async () =>
        run.id && tenantId
          ? releaseFailedVoiceoverRunStep({
              tenantId, runId: run.id, uncertainTts: false, voiceoverError: 'PERSONA_VOICE_CLONE_REQUIRED',
            })
          : undefined,
      );
      return buildMissingPersonaVoiceResponse(persona.displayName, plan, script);
    }
  }

  const resolvedRenderMode: SaasRenderMode | null = tierScopedData.renderMode ?? data.renderMode ?? null;
  return persistVoiceoverBundleAndDispatch({
    step,
    data,
    tenantId,
    stableCampaignId,
    plan,
    script,
    stageSummary,
    persona,
    hookDirective,
    run,
    resolvedRenderMode,
    effectiveRenderTier,
  });
}

export const nicheVideoDispatcher = inngest.createFunction(
  { id: 'niche-video-dispatcher', name: 'Niche Video Campaign Dispatcher', retries: 2 },
  { event: 'niche.video.campaign.requested' },
  async ({ event, step }) =>
    runNicheVideoDispatcherHandler({
      event,
      step: {
        run: <T>(id: string, fn: () => Promise<T>) => step.run(id, fn) as Promise<T>,
        sendEvent: (id, payload) => step.sendEvent(id, payload as Parameters<typeof step.sendEvent>[1]),
      },
    }),
);
