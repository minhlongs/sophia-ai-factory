/**
 * Sophia MCP Tool Execution Engine (Pure Deterministic Domain Handlers)
 *
 * Executes all 8 Sophia Video & ZAi Affiliate MCP tools with strict Zod
 * validation, Direct-Brand-Only network guards, and owner-scoped execution context.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/mcp-tool-handlers
 */

import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar/zai-verified-index';
import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  DIRECT_BRAND_SAAS_NETWORKS,
  type ZaiDirectBrandNetworkSlug,
} from '@/tree/affiliate/zai-radar/zai-radar-types';
import { exportFcpxml110 } from '@/tree/video/cn-cinema-director/fcpxml-110-exporter';
import { computeGeoPrimeStaggerSchedule } from '@/tree/publishing/viral-distribution/geo-prime-stagger-scheduler';
import {
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { SOPHIA_BASE_URL } from '@/seed/aeo/ground-truth-catalog';
import { resolveGeoReviewPage, sanitizeGeoSlug } from '@/tree/affiliate/geo-landing';
import { queryAnonymizedB2bVaultDemandSignals } from '@/tree/affiliate/b2b-vault/b2b-vault-demand-signals';
import { SOPHIA_MCP_INSPIRATION_GALLERY } from './mcp-inspiration-gallery';
import {
  ComputePrimeScheduleInputSchema,
  ExportFcpxmlInputSchema,
  IngestZaiHandoffInputSchema,
  ListInspirationWorkflowsInputSchema,
  PlanFunnelInputSchema,
  ScoreVideoConversionInputSchema,
  ZaiHuntDealsInputSchema,
  ZaiReconcileDirectUsdInputSchema,
} from './mcp-tool-definitions';
import {
  MarketingStrategyGateError,
  SynthesizeByokFalMediaInputSchema,
  assertMarketingStrategyGatePass,
  handleCompileGeoSeoPack,
  handleExecuteMarketingCampaign,
  handlePullMarketingTelemetry,
  reconcileStrategyClaimsAgainstUiEvidence,
  synthesizeByokFalMediaInWorkerRam,
  synthesizeDefaultMarketingStrategyBrief,
  type ByokFalMediaSynthesizerDeps,
  type MarketingStrategyBriefV1,
} from './marketing-execution';
import {
  executeIssueSovereignLeaseTool,
  executeSyncSovereignOracleTool,
} from './sovereign-moat';
import {
  executeRunVlm5PassQaCriticTool,
  executeSignC2paMp4CredentialsTool,
} from './wave26-deai-tools';
import { executeCheckByokBalanceTool } from './byok-balance-mcp-tool';
import { executeCheckSocialChannelReadinessTool } from './social-channel-readiness-mcp-tool';
import { executeSyncMaster347PolicyLedgerTool } from './master-347-policy-sync-mcp-tool';
import {
  DeepResearchInputSchema,
  runByokDeepResearchInWorkerRam,
  type ByokDeepResearchDeps,
} from './deep-research';
import type { McpToolCallContext, SophiaMcpToolName } from './mcp-protocol-types';

const DIRECT_BRAND_SET: ReadonlySet<string> = new Set(DIRECT_BRAND_SAAS_NETWORKS);
const BLOCKED_INTERMEDIARY_SET: ReadonlySet<string> = new Set([
  ...BLOCKED_INTERMEDIARY_NETWORKS,
  'commissionjunction',
  'flexoffers',
  'tradedoubler',
  'linkshare',
  'pepperjam',
]);

function validateDirectBrandNetwork(
  rawNetwork: string,
): { readonly ok: true; readonly network: ZaiDirectBrandNetworkSlug } | { readonly ok: false; readonly message: string } {
  const normalized = rawNetwork.trim().toLowerCase();
  if (BLOCKED_INTERMEDIARY_SET.has(normalized)) {
    return {
      ok: false,
      message: `Blocked intermediary marketplace "${normalized}". Sophia ZAi enforces Direct-Brand-Only SaaS programs (${DIRECT_BRAND_SAAS_NETWORKS.join(', ')}).`,
    };
  }
  if (!DIRECT_BRAND_SET.has(normalized)) {
    return {
      ok: false,
      message: `Unsupported network "${normalized}". Only Direct-Brand SaaS networks are accepted: ${DIRECT_BRAND_SAAS_NETWORKS.join(', ')}.`,
    };
  }
  return { ok: true, network: normalized as ZaiDirectBrandNetworkSlug };
}

export type ToolExecutionResult =
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly code: 'INVALID_PARAMS' | 'EXECUTION_ERROR'; readonly message: string };

function sanitizeSubId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || 'sophia_offer';
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function scoreHookAxis(hookText: string, isVi: boolean, fixes: string[]): number {
  const words = countWords(hookText);
  let score = 10;
  if (words >= 5 && words <= 18) {
    score += 6;
  } else {
    fixes.push(
      isVi
        ? 'Rút gọn hook 3 giây đầu về khoảng 6–18 từ.'
        : 'Tighten opening hook to 6–18 punchy words.',
    );
  }
  if (/\d|%|\?|!|stop|ngừng|đừng|watch|xem/i.test(hookText)) {
    score += 4;
  } else {
    fixes.push(
      isVi
        ? 'Thêm con số cụ thể hoặc câu hỏi mở gây tò mò trong hook.'
        : 'Add a concrete number or curiosity trigger in the hook.',
    );
  }
  return score;
}

function scoreProofAxis(lowerTranscript: string, hasLiveUiProof: boolean, isVi: boolean, fixes: string[]): number {
  let score = hasLiveUiProof ? 15 : 6;
  if (/screen|demo|click|dashboard|màn hình|thực tế|giao diện/i.test(lowerTranscript)) {
    score += 5;
  }
  if (!hasLiveUiProof) {
    fixes.push(
      isVi
        ? 'Chèn cảnh quay màn hình UI thật trong 5–12 giây đầu.'
        : 'Insert live product UI screen capture within seconds 5–12.',
    );
  }
  return score;
}

function scorePacingAxis(durationSec: number, wpm: number, isVi: boolean, fixes: string[]): number {
  let score = 10;
  const isShort = durationSec <= 65;
  const durationOptimal =
    (isShort && durationSec >= 20 && durationSec <= 60) ||
    (!isShort && durationSec >= 180 && durationSec <= 900);
  if (durationOptimal) {
    score += 5;
  } else {
    fixes.push(
      isVi
        ? 'Điều chỉnh thời lượng về 25–55s (Short) hoặc 5–12 phút (Long).'
        : 'Target 25–55s for Shorts or 5–12 min for Long-form.',
    );
  }
  if (wpm >= 110 && wpm <= 190) {
    score += 5;
  } else {
    fixes.push(
      isVi
        ? `Tốc độ đọc hiện tại ${wpm} từ/phút — tối ưu quanh 130–170 từ/phút.`
        : `Current pace is ${wpm} WPM — tighten toward 130–170 WPM.`,
    );
  }
  return score;
}

function scoreOfferAxis(
  lowerTranscript: string,
  vanityCoupon: string | undefined,
  isVi: boolean,
  fixes: string[],
): number {
  let score = 8;
  const mentionsCoupon = Boolean(vanityCoupon && lowerTranscript.includes(vanityCoupon.toLowerCase()));
  if (mentionsCoupon) {
    score += 7;
  } else if (vanityCoupon) {
    fixes.push(
      isVi
        ? `Nhắc rõ mã giảm giá "${vanityCoupon}" trong lời thoại CTA.`
        : `Speak vanity coupon "${vanityCoupon}" explicitly in the CTA.`,
    );
  }
  if (/link|comment|bio|bình luận|ghim|trial|dùng thử/i.test(lowerTranscript)) {
    score += 5;
  } else {
    fixes.push(
      isVi
        ? 'Thêm CTA chỉ rõ link ghim ở bình luận đầu hoặc bio.'
        : 'Add an explicit CTA pointing to the pinned comment or bio link.',
    );
  }
  return score;
}

function scoreTrustAxis(lowerTranscript: string, isVi: boolean, fixes: string[]): number {
  if (/guaranteed millions|100% free money|kiếm tiền tỷ chắc chắn|get rich overnight/i.test(lowerTranscript)) {
    fixes.push(
      isVi
        ? 'Loại bỏ cụm từ cam kết thu nhập quá đà để tránh bóp tương tác.'
        : 'Remove hype income claims to protect trust and platform reach.',
    );
    return 7;
  }
  return 19;
}

function scoreToGrade(total: number): 'A' | 'B' | 'C' | 'D' {
  if (total >= 85) return 'A';
  if (total >= 70) return 'B';
  if (total >= 55) return 'C';
  return 'D';
}

function handleZaiHuntDeals(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ZaiHuntDealsInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid parameters' };
  }
  const { minScore, category, query, limit } = parsed.data;
  const catLower = category?.toLowerCase();
  const qLower = query?.toLowerCase();

  const matched = ZAI_VERIFIED_DEALS.filter((deal) => {
    if (minScore !== undefined && deal.weightedScore < minScore) return false;
    if (catLower) {
      const hay = `${deal.network} ${deal.commissionTerms} ${deal.hookAngleEn} ${deal.hookAngleVi}`.toLowerCase();
      if (!hay.includes(catLower)) return false;
    }
    if (qLower) {
      const hay = `${deal.slug} ${deal.brandName} ${deal.domain} ${deal.network} ${deal.hookAngleEn} ${deal.hookAngleVi}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  }).sort((a, b) => b.weightedScore - a.weightedScore);

  const deals = matched.slice(0, limit).map((d) => ({
    slug: d.slug,
    brandName: d.brandName,
    domain: d.domain,
    productUrl: d.productUrl,
    programUrl: d.programUrl,
    network: d.network,
    weightedScore: d.weightedScore,
    decision: d.decision,
    commissionTerms: d.commissionTerms,
    evBaseUsd: d.evBaseUsd,
    recommendedVanityCoupon: d.recommendedVanityCoupon,
    hookAngleVi: d.hookAngleVi,
    hookAngleEn: d.hookAngleEn,
  }));

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      totalMatched: matched.length,
      deals,
    },
  };
}

function build1Long3ShortSlots(params: {
  readonly productName: string;
  readonly productUrl: string;
  readonly coupon: string;
  readonly subBase: string;
  readonly locale: GlobalVideoLocale;
  readonly strategyBrief?: MarketingStrategyBriefV1;
}) {
  const { productName, productUrl, coupon, subBase, locale, strategyBrief } = params;
  const langSpec = GLOBAL_VIDEO_LANGUAGE_SPECS[locale];
  const isVi = locale === 'vi';
  const icpRole = strategyBrief?.primaryIcp.roleTitle ?? 'SaaS Growth Lead & Solo Agency Operator';
  const incumbent = strategyBrief?.competitorSwitchingWedge.incumbents[0] ?? 'legacy tools';

  return [
    {
      slotId: 'long_01',
      format: '16:9',
      resolution: '1920x1080',
      platform: 'youtube_long',
      targetDurationSec: 105,
      subId: `${subBase}_yt_long`,
      awarenessStage: 'most_aware' as const,
      awarenessJob: `L5 Full B2B Buyer Evaluation (4 Chapters + Honest bestFor/notIdealFor Trade-Off + ROI Start) for ${icpRole}`,
      angle: isVi ? 'Hướng dẫn thực chiến từ A–Z kèm so sánh chi phí' : 'End-to-end live workflow walkthrough & ROI breakdown',
      hook: isVi
        ? `Đây là cách mình dùng ${productName} để tiết kiệm 10 giờ/tuần — xem thực tế trên màn hình.`
        : `Here is how I use ${productName} to save 10 hours a week — live screen proof inside.`,
      cta: isVi
        ? `Dùng mã ${coupon} ${langSpec.spokenLinkPhrase} (${productUrl}).`
        : `Use code ${coupon} ${langSpec.spokenLinkPhrase} (${productUrl}).`,
    },
    {
      slotId: 'short_01',
      format: '9:16',
      resolution: '1080x1920',
      platform: 'youtube_shorts_tiktok_reels',
      targetDurationSec: 38,
      subId: `${subBase}_sh1_pain`,
      awarenessStage: 'problem_aware' as const,
      awarenessJob: `L2 Problem-Aware (PAS Cost/Time Leak) for ${icpRole}`,
      angle: isVi ? 'Nỗi đau tốn thời gian → Giải pháp 30 giây' : 'Pain-point switch → 30-second workflow fix',
      hook: isVi
        ? `Ngừng làm thủ công! ${productName} xử lý xong việc này trong đúng 30 giây.`
        : `Stop doing this manually — ${productName} finishes the entire job in 30 seconds.`,
      cta: `${isVi ? 'Mã ưu đãi' : 'Partner code'} ${coupon} · ${langSpec.spokenLinkPhrase}.`,
    },
    {
      slotId: 'short_02',
      format: '9:16',
      resolution: '1080x1920',
      platform: 'youtube_shorts_tiktok_reels',
      targetDurationSec: 42,
      subId: `${subBase}_sh2_ui`,
      awarenessStage: 'solution_aware' as const,
      awarenessJob: 'L3 Solution-Aware (BAB Live Mechanism / Verified Workflow)',
      angle: isVi ? 'Quay màn hình UI thật tốc độ cao (Split-Screen Proof)' : 'Live UI speedrun proof (Split-Screen)',
      hook: isVi
        ? `Xem màn hình thật: 3 click trong ${productName} tạo ra kết quả ngay lập tức.`
        : `Watch the live screen: 3 clicks inside ${productName} ship a finished result.`,
      cta: `${isVi ? 'Thử ngay với mã' : 'Try it with code'} ${coupon} · ${langSpec.spokenLinkPhrase}.`,
    },
    {
      slotId: 'short_03',
      format: '9:16',
      resolution: '1080x1920',
      platform: 'youtube_shorts_tiktok_reels',
      targetDurationSec: 45,
      subId: `${subBase}_sh3_coupon`,
      awarenessStage: 'product_aware' as const,
      awarenessJob: `L4 Product/Comparison-Aware (Switching Wedge vs ${incumbent} + Break-Even ROI)`,
      angle: isVi ? 'So sánh giá & mở khóa mã ưu đãi đối tác' : 'Pricing breakdown & vanity coupon unlock',
      hook: isVi
        ? `Đừng trả full giá cho ${productName} trước khi biết mẹo nhập mã ${coupon} này.`
        : `Never pay full price for ${productName} before applying partner code ${coupon}.`,
      cta: `${isVi ? 'Nhập mã' : 'Apply code'} ${coupon} ${langSpec.spokenLinkPhrase}.`,
    },
  ];
}

function handlePlanFunnel(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = PlanFunnelInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid parameters' };
  }
  const { productName, productUrl, vanityCoupon, baseSubId, locale, strategyBrief, requireLockedStrategy, hasLiveDomProof } =
    parsed.data;

  const targetHost = new URL(productUrl).hostname.replace(/^www\./, '').toLowerCase();
  const matchedDeal = ZAI_VERIFIED_DEALS.find(
    (d) =>
      d.domain.toLowerCase() === targetHost ||
      d.brandName.toLowerCase() === productName.trim().toLowerCase(),
  );

  let resolvedBrief: MarketingStrategyBriefV1;
  try {
    if (strategyBrief !== undefined || requireLockedStrategy) {
      resolvedBrief = assertMarketingStrategyGatePass(strategyBrief);
    } else {
      resolvedBrief = synthesizeDefaultMarketingStrategyBrief({
        productName,
        productUrl,
        targetDomain: matchedDeal?.domain ?? targetHost,
        cookieWindowDays: matchedDeal?.cookieDays ?? 60,
        commissionPct: matchedDeal?.commissionRatePct ?? null,
        entryPriceUsd: matchedDeal?.productPriceUsd ?? null,
      });
    }
  } catch (err) {
    if (err instanceof MarketingStrategyGateError) {
      return { ok: false, code: 'INVALID_PARAMS', message: err.message };
    }
    return { ok: false, code: 'INVALID_PARAMS', message: err instanceof Error ? err.message : 'Invalid strategyBrief' };
  }

  const subBase = sanitizeSubId(baseSubId ?? productName);
  const coupon = vanityCoupon ?? 'PARTNER20';
  const rawSlots = build1Long3ShortSlots({
    productName,
    productUrl,
    coupon,
    subBase,
    locale,
    strategyBrief: resolvedBrief,
  });

  const claimReconciliation = reconcileStrategyClaimsAgainstUiEvidence({
    brief: resolvedBrief,
    slotTexts: rawSlots.map((slot) => ({ slotId: slot.slotId, text: slot.hook })),
    hasLiveDomProof,
    verifiedCommissionPct: matchedDeal?.commissionRatePct ?? null,
    verifiedEntryPriceUsd: matchedDeal?.productPriceUsd ?? null,
    strictRejectOnConflict: false,
  });

  const reconciledMap = new Map(claimReconciliation.reconciledSlots.map((s) => [s.slotId, s.reconciledText]));
  const slots = rawSlots.map((slot) => ({
    ...slot,
    hook: reconciledMap.get(slot.slotId) ?? slot.hook,
  }));

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      productName,
      productUrl,
      vanityCoupon: coupon,
      locale,
      packRatio: '1_long_3_short',
      strategyBrief: resolvedBrief,
      claimReconciliation,
      slots,
    },
  };
}

function handleScoreVideoConversion(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ScoreVideoConversionInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid parameters' };
  }
  const { hookText, fullTranscript, durationSec, vanityCoupon, hasLiveUiProof, locale } = parsed.data;
  const isVi = locale === 'vi';
  const wpm = Math.round((countWords(fullTranscript) / durationSec) * 60);
  const lowerTranscript = fullTranscript.toLowerCase();
  const autoFixes: string[] = [];

  const hookVelocity = scoreHookAxis(hookText, isVi, autoFixes);
  const liveUiProof = scoreProofAxis(lowerTranscript, hasLiveUiProof, isVi, autoFixes);
  const pacingFit = scorePacingAxis(durationSec, wpm, isVi, autoFixes);
  const offerClarity = scoreOfferAxis(lowerTranscript, vanityCoupon, isVi, autoFixes);
  const trustVoice = scoreTrustAxis(lowerTranscript, isVi, autoFixes);
  const score = Math.min(99, hookVelocity + liveUiProof + pacingFit + offerClarity + trustVoice);

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      score,
      grade: scoreToGrade(score),
      estimatedWpm: wpm,
      axes: { hookVelocity, liveUiProof, pacingFit, offerClarity, trustVoice },
      autoFixes,
    },
  };
}

function handleExportFcpxml(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ExportFcpxmlInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid FCPXML parameters' };
  }
  try {
    const fcpxml = exportFcpxml110(parsed.data);
    return {
      ok: true,
      data: {
        ownerId: ctx.ownerId,
        format: 'fcpxml-1.10',
        bytes: new TextEncoder().encode(fcpxml).byteLength,
        tracks: {
          video: parsed.data.videoTracks.length,
          audio: parsed.data.audioTracks.length,
          subtitles: parsed.data.subtitleCues.length,
        },
        fcpxml,
      },
    };
  } catch (err) {
    return { ok: false, code: 'INVALID_PARAMS', message: err instanceof Error ? err.message : 'FCPXML export rejected input' };
  }
}

function handleComputePrimeSchedule(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ComputePrimeScheduleInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid schedule parameters' };
  }
  try {
    const schedule = computeGeoPrimeStaggerSchedule({
      videoLocale: parsed.data.videoLocale,
      nowUnixSec: parsed.data.nowUnixSec ?? Math.floor(Date.now() / 1000),
      seedKey: `${ctx.ownerId}:${parsed.data.seedKey}`,
      lastChannelPostUnixSec: parsed.data.lastChannelPostUnixSec,
    });
    return { ok: true, data: { ownerId: ctx.ownerId, schedule } };
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: err instanceof Error ? err.message : 'Invalid schedule timestamp',
    };
  }
}

function handleListInspirationWorkflows(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ListInspirationWorkflowsInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid filter parameters' };
  }
  const { locale, category } = parsed.data;
  const workflows = SOPHIA_MCP_INSPIRATION_GALLERY.filter(
    (w) => !category || w.category === category,
  ).map((w) => ({
    id: w.id,
    category: w.category,
    title: locale === 'vi' ? w.titleVi : w.titleEn,
    summary: locale === 'vi' ? w.summaryVi : w.summaryEn,
    outcomeBadge: locale === 'vi' ? w.outcomeBadgeVi : w.outcomeBadgeEn,
    toolsUsed: w.toolsUsed,
    prompt: locale === 'vi' ? w.promptVi : w.promptEn,
  }));

  return { ok: true, data: { ownerId: ctx.ownerId, locale, count: workflows.length, workflows } };
}

function classifyReconcileStatus(
  varianceUsd: number,
  variancePct: number,
): 'matched' | 'under_reported' | 'over_reported' {
  const absUsd = Math.abs(varianceUsd);
  if (absUsd <= 0.5 || (Math.abs(variancePct) <= 2 && absUsd <= 50)) {
    return 'matched';
  }
  return varianceUsd < 0 ? 'under_reported' : 'over_reported';
}

function buildReconcileDiagnostics(params: {
  readonly status: 'matched' | 'under_reported' | 'over_reported';
  readonly brandName: string;
  readonly network: ZaiDirectBrandNetworkSlug;
  readonly varianceUsd: number;
  readonly variancePct: number;
  readonly isVi: boolean;
}): string[] {
  const { status, brandName, network, varianceUsd, variancePct, isVi } = params;
  const absVarianceUsd = Number(Math.abs(varianceUsd).toFixed(2));
  if (status === 'under_reported') {
    return [
      isVi
        ? `Hụt $${absVarianceUsd} (${variancePct}%) trên cổng ${brandName} (${network}) — kiểm tra đơn chưa gắn sub_id hoặc hết hạn cookie dùng thử.`
        : `Shortfall of $${absVarianceUsd} (${variancePct}%) on ${brandName} (${network}) portal — check missing sub_id passthrough or trial-to-paid cookie expiry.`,
      isVi
        ? 'Đối chiếu mã giảm giá (vanity coupon) đã nhập nhưng chưa cộng hoa hồng và danh sách hoàn tiền/chargeback trong kỳ.'
        : 'Cross-check redeemed vanity coupons missing affiliate credit and any in-period refund or chargeback clawbacks.',
    ];
  }
  if (status === 'over_reported') {
    return [
      isVi
        ? `Cổng ${brandName} ghi nhận cao hơn dự kiến +$${absVarianceUsd} (+${variancePct}%) — có thể do gia hạn recurring từ kỳ trước hoặc nâng gói.`
        : `${brandName} portal reported +$${absVarianceUsd} (+${variancePct}%) above expected — likely recurring renewals or plan upgrades from prior cohorts.`,
    ];
  }
  return [
    isVi
      ? `Khớp số liệu trong ngưỡng an toàn (chênh lệch $${varianceUsd}, ${variancePct}%) trên cổng trực tiếp ${brandName}.`
      : `Reconciliation matched within tolerance ($${varianceUsd}, ${variancePct}%) on ${brandName}'s direct partner portal.`,
  ];
}

function buildSelfWithdrawalChecklist(params: {
  readonly portalRef: string;
  readonly reportedPortalUsd: number;
  readonly periodLabel: string;
  readonly isVi: boolean;
}): string[] {
  const { portalRef, reportedPortalUsd, periodLabel, isVi } = params;
  if (isVi) {
    return [
      `Đăng nhập trực tiếp vào ${portalRef} (Sophia KHÔNG giữ hộ hoặc chi trả hộ hoa hồng).`,
      `Xác nhận số dư đã duyệt $${reportedPortalUsd.toFixed(2)} cho kỳ ${periodLabel}.`,
      'Tự rút tiền trực tiếp từ cổng đối tác SaaS về tài khoản ngân hàng / Wise / Payoneer / ví USDT cá nhân của bạn.',
      'Lưu biên lai đối soát vào ZAi CLI (`zai reconcile record`) để khóa sổ kỳ này.',
    ];
  }
  return [
    `Log in directly to ${portalRef} (Sophia NEVER custodies or disburses affiliate payouts).`,
    `Verify the approved $${reportedPortalUsd.toFixed(2)} balance for period ${periodLabel}.`,
    'Self-withdraw directly from the SaaS vendor partner portal to your own bank / Wise / Payoneer / USDT wallet.',
    'Record the payout receipt in ZAi CLI (`zai reconcile record`) to close the period.',
  ];
}

function handleZaiReconcileDirectUsd(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = ZaiReconcileDirectUsdInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid reconciliation parameters' };
  }
  const {
    brandName,
    network,
    vendorPortalUrl,
    periodLabel,
    expectedUsd,
    reportedPortalUsd,
    trackedClicks,
    trackedConversions,
    locale,
  } = parsed.data;

  const networkCheck = validateDirectBrandNetwork(network);
  if (!networkCheck.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: networkCheck.message };
  }

  const isVi = locale === 'vi';
  const varianceUsd = Number((reportedPortalUsd - expectedUsd).toFixed(2));
  const variancePct =
    expectedUsd > 0
      ? Number(((varianceUsd / expectedUsd) * 100).toFixed(2))
      : reportedPortalUsd > 0
        ? 100
        : 0;
  const status = classifyReconcileStatus(varianceUsd, variancePct);
  const leakDiagnostics = buildReconcileDiagnostics({
    status,
    brandName,
    network: networkCheck.network,
    varianceUsd,
    variancePct,
    isVi,
  });
  const portalRef = vendorPortalUrl ?? `${brandName} Partner Portal (${networkCheck.network})`;
  const selfWithdrawalChecklist = buildSelfWithdrawalChecklist({
    portalRef,
    reportedPortalUsd,
    periodLabel,
    isVi,
  });

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      brandName,
      network: networkCheck.network,
      periodLabel,
      vendorPortalUrl: vendorPortalUrl ?? null,
      settlementModel: 'brand_direct_to_creator',
      custodyMode: 'reconciliation_only_self_withdraw_on_saas',
      payoutHandledBySophia: false,
      expectedUsd,
      reportedPortalUsd,
      varianceUsd,
      variancePct,
      status,
      trackedClicks: trackedClicks ?? null,
      trackedConversions: trackedConversions ?? null,
      leakDiagnostics,
      selfWithdrawalChecklist,
    },
  };
}

function handleIngestZaiHandoff(rawArgs: unknown, ctx: McpToolCallContext): ToolExecutionResult {
  const parsed = IngestZaiHandoffInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_PARAMS', message: parsed.error.issues[0]?.message ?? 'Invalid ZAi handoff bundle' };
  }
  const {
    schemaVersion,
    dealSlug,
    brandName,
    productUrl,
    network,
    humanApprovalProof,
    vanityCoupon,
    baseSubId,
    commissionTerms,
    evBaseUsd,
    locale,
    nowUnixSec,
  } = parsed.data;

  const networkCheck = validateDirectBrandNetwork(network);
  if (!networkCheck.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: networkCheck.message };
  }

  const subBase = sanitizeSubId(baseSubId ?? dealSlug ?? brandName);
  const coupon = vanityCoupon ?? 'PARTNER20';
  const isVi = locale === 'vi';
  const slots = build1Long3ShortSlots({
    productName: brandName,
    productUrl,
    coupon,
    subBase,
    locale,
  });

  let primeSchedule: ReturnType<typeof computeGeoPrimeStaggerSchedule>;
  try {
    primeSchedule = computeGeoPrimeStaggerSchedule({
      videoLocale: locale,
      nowUnixSec: nowUnixSec ?? Math.floor(Date.now() / 1000),
      seedKey: `${ctx.ownerId}:zai_handoff:${dealSlug ?? subBase}`,
    });
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: err instanceof Error ? err.message : 'Invalid schedule timestamp in ZAi handoff',
    };
  }

  const hyperframesMotionBlock = {
    engine: 'hyperframes' as const,
    license: 'Apache-2.0' as const,
    fps: 60 as const,
    presetId: 'hf_saas_split_proof_60fps' as const,
    longCanvas: '1920x1080' as const,
    shortCanvas: '1080x1920' as const,
    recommendedBlocks: [
      {
        blockId: 'hook_kinetic_banner',
        durationSec: 3,
        purpose: isVi
          ? `Mở đầu 3 giây kinetic headline + số liệu ROI cho ${brandName}`
          : `3s kinetic headline + ROI proof opener for ${brandName}`,
      },
      {
        blockId: 'live_ui_callout_zoom',
        durationSec: 12,
        purpose: isVi
          ? 'Zoom màn hình UI thật 1.85x + thẻ so sánh gói SaaS trực tiếp'
          : '1.85x live UI zoom + direct SaaS pricing callout card',
      },
      {
        blockId: 'coupon_lower_third_toast',
        durationSec: 7,
        purpose: isVi
          ? `Thẻ mã ưu đãi ${coupon} kèm chỉ dẫn bình luận ghim`
          : `Vanity coupon toast (${coupon}) with pinned comment pointer`,
      },
    ],
  };

  const geoLocale: 'vi' | 'en' = locale === 'vi' ? 'vi' : 'en';
  const geoSlug = sanitizeGeoSlug(dealSlug ?? '') || sanitizeGeoSlug(brandName) || 'saas-offer';
  const reviewPage = resolveGeoReviewPage(geoSlug, { locale: geoLocale });
  const compareSlug = reviewPage.relatedCompareSlug;
  const bestCategorySlug = reviewPage.relatedCategorySlug;
  const dealsNicheSlug = reviewPage.relatedDealsSlug;
  const geoHubAssets = {
    shopifyRequired: false as const,
    locale: geoLocale,
    brandSlug: geoSlug,
    reviewUrl: `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}`,
    reviewMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}/md`,
    compareUrl: `${SOPHIA_BASE_URL}/${geoLocale}/compare/${compareSlug}`,
    compareMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/compare/${compareSlug}/md`,
    bestCategoryUrl: `${SOPHIA_BASE_URL}/${geoLocale}/best/${bestCategorySlug}`,
    bestCategoryMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/best/${bestCategorySlug}/md`,
    dealsNicheUrl: `${SOPHIA_BASE_URL}/${geoLocale}/deals/${dealsNicheSlug}`,
    dealsNicheMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/deals/${dealsNicheSlug}/md`,
  };

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      schemaVersion,
      dealSlug: dealSlug ?? subBase,
      brandName,
      productUrl,
      network: networkCheck.network,
      settlementModel: 'brand_direct_to_creator',
      payoutHandledBySophia: false,
      humanApprovalProof,
      commissionTerms: commissionTerms ?? null,
      evBaseUsd: evBaseUsd ?? null,
      funnel: {
        packRatio: '1_long_3_short',
        longResolution: '1920x1080',
        shortResolution: '1080x1920',
        vanityCoupon: coupon,
        locale,
        slots,
      },
      hyperframesMotionBlock,
      primeSchedule,
      geoHubAssets,
    },
  };
}

export function executeSophiaMcpTool(
  toolName: SophiaMcpToolName,
  rawArgs: unknown,
  ctx: McpToolCallContext,
): ToolExecutionResult {
  switch (toolName) {
    case 'sophia_zai_hunt_deals':
      return handleZaiHuntDeals(rawArgs, ctx);
    case 'sophia_plan_1long_3short_funnel':
      return handlePlanFunnel(rawArgs, ctx);
    case 'sophia_score_video_conversion':
      return handleScoreVideoConversion(rawArgs, ctx);
    case 'sophia_export_fcpxml_110':
      return handleExportFcpxml(rawArgs, ctx);
    case 'sophia_compute_prime_schedule':
      return handleComputePrimeSchedule(rawArgs, ctx);
    case 'sophia_list_inspiration_workflows':
      return handleListInspirationWorkflows(rawArgs, ctx);
    case 'sophia_zai_reconcile_direct_usd':
      return handleZaiReconcileDirectUsd(rawArgs, ctx);
    case 'sophia_ingest_zai_handoff':
      return handleIngestZaiHandoff(rawArgs, ctx);
    case 'sophia_execute_marketing_campaign':
      return handleExecuteMarketingCampaign(rawArgs, ctx);
    case 'sophia_compile_geo_seo_pack':
      return handleCompileGeoSeoPack(rawArgs, ctx);
    case 'sophia_pull_marketing_telemetry':
      return handlePullMarketingTelemetry(rawArgs, ctx);
    case 'sophia_issue_zai_sovereign_lease':
    case 'sophia_sync_zai_sovereign_oracle':
    case 'sophia_run_vlm_5pass_qa_critic':
    case 'sophia_sign_c2pa_mp4_credentials':
    case 'sophia_check_byok_balance':
    case 'sophia_check_social_channel_readiness':
    case 'sophia_sync_master_347_policy_ledger':
      return {
        ok: false,
        code: 'EXECUTION_ERROR',
        message: `Tool "${toolName}" requires async execution; call executeSophiaMcpToolAsync.`,
      };
  }
}

async function executeSovereignMoatAsyncTool(
  toolName: 'sophia_issue_zai_sovereign_lease' | 'sophia_sync_zai_sovereign_oracle',
  rawArgs: unknown,
  ctx: McpToolCallContext,
): Promise<ToolExecutionResult> {
  if (toolName === 'sophia_issue_zai_sovereign_lease') {
    const requireConfiguredKey =
      Boolean(ctx.publicKeySpkiPemOrB64Url && !ctx.privateKeyPkcs8PemOrB64Url) ||
      (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production');
    const res = await executeIssueSovereignLeaseTool(rawArgs, {
      ownerId: ctx.ownerId,
      keyId: ctx.keyId ?? 'default',
      tier: ctx.tier ?? 'BASIC',
      privateKeyPkcs8PemOrB64Url: ctx.privateKeyPkcs8PemOrB64Url,
      publicKeySpkiPemOrB64Url: ctx.publicKeySpkiPemOrB64Url,
      requireConfiguredKey,
    });
    return res.ok
      ? { ok: true, data: res.data }
      : { ok: false, code: res.code === 'EXECUTION_ERROR' ? 'EXECUTION_ERROR' : 'INVALID_PARAMS', message: res.message };
  }

  const res = await executeSyncSovereignOracleTool(rawArgs, {
    ownerId: ctx.ownerId,
    keyId: ctx.keyId,
    tier: ctx.tier ?? 'BASIC',
  });
  return res.ok
    ? { ok: true, data: res.data }
    : { ok: false, code: res.code === 'EXECUTION_ERROR' ? 'EXECUTION_ERROR' : 'INVALID_PARAMS', message: res.message };
}

function extractShort01Transcript(dataRecord: Record<string, unknown>, fallback: string): string {
  const pack = dataRecord.videoProductionPack;
  if (typeof pack !== 'object' || pack === null || Array.isArray(pack)) {
    return fallback;
  }
  const slots = (pack as Record<string, unknown>).slots;
  if (!Array.isArray(slots)) {
    return fallback;
  }
  for (const entry of slots) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const slot = entry as Record<string, unknown>;
    if (
      slot.slotId === 'short_01' &&
      typeof slot.spokenTranscript === 'string' &&
      slot.spokenTranscript.trim().length > 0
    ) {
      return slot.spokenTranscript.trim();
    }
  }
  return fallback;
}

async function executeMarketingCampaignAsync(
  rawArgs: unknown,
  ctx: McpToolCallContext,
  deps?: { readonly byokFalMedia?: ByokFalMediaSynthesizerDeps },
): Promise<ToolExecutionResult> {
  const syncResult = handleExecuteMarketingCampaign(rawArgs, ctx);
  if (!syncResult.ok) {
    return syncResult;
  }
  const rawRecord =
    typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : null;
  if (rawRecord?.synthesizeByokFalMedia === undefined) {
    return syncResult;
  }
  const parsedFal = SynthesizeByokFalMediaInputSchema.safeParse(rawRecord.synthesizeByokFalMedia);
  if (!parsedFal.success || !parsedFal.data.enabled) {
    return syncResult;
  }
  const dataRecord = syncResult.data as Record<string, unknown>;
  const brandName =
    typeof dataRecord.brandName === 'string' && dataRecord.brandName.trim()
      ? dataRecord.brandName.trim()
      : 'SaaS Brand';
  const defaultVoiceoverText = extractShort01Transcript(dataRecord, brandName);
  const byokFalMedia = await synthesizeByokFalMediaInWorkerRam(
    {
      ownerId: ctx.ownerId,
      brandName,
      defaultVoiceoverText,
      campaignId: typeof dataRecord.campaignId === 'string' ? dataRecord.campaignId : undefined,
      productUrl: typeof dataRecord.productUrl === 'string' ? dataRecord.productUrl : undefined,
      locale: typeof dataRecord.locale === 'string' ? dataRecord.locale : undefined,
      db: ctx.db,
      request: parsedFal.data,
    },
    deps?.byokFalMedia,
  );
  return {
    ok: true,
    data: {
      ...dataRecord,
      byokFalMedia,
    },
  };
}

async function executeZaiHuntDealsAsync(
  rawArgs: unknown,
  ctx: McpToolCallContext,
  deps?: { readonly deepResearch?: ByokDeepResearchDeps },
): Promise<ToolExecutionResult> {
  const syncResult = handleZaiHuntDeals(rawArgs, ctx);
  if (!syncResult.ok) {
    return syncResult;
  }
  const rawRecord =
    typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : null;
  if (rawRecord?.deepResearch === undefined) {
    return syncResult;
  }
  const parsedDr = DeepResearchInputSchema.safeParse(rawRecord.deepResearch);
  if (!parsedDr.success || !parsedDr.data.enabled) {
    return syncResult;
  }
  const dataRecord = syncResult.data as Record<string, unknown>;
  const dealsArr = Array.isArray(dataRecord.deals) ? dataRecord.deals : [];
  const topDeal =
    dealsArr[0] && typeof dealsArr[0] === 'object'
      ? (dealsArr[0] as Record<string, unknown>)
      : null;
  const dossier = await runByokDeepResearchInWorkerRam(
    {
      ownerId: ctx.ownerId,
      request: parsedDr.data,
      fallbackBrandName: typeof topDeal?.brandName === 'string' ? topDeal.brandName : undefined,
      fallbackTargetUrl: typeof topDeal?.productUrl === 'string' ? topDeal.productUrl : undefined,
    },
    deps?.deepResearch,
  );
  return {
    ok: true,
    data: {
      ...dataRecord,
      deepResearchDossier: dossier,
    },
  };
}

export async function executeSophiaMcpToolAsync(
  toolName: SophiaMcpToolName,
  rawArgs: unknown,
  ctx: McpToolCallContext,
  deps?: {
    readonly byokFalMedia?: ByokFalMediaSynthesizerDeps;
    readonly deepResearch?: ByokDeepResearchDeps;
  },
): Promise<ToolExecutionResult> {
  if (toolName === 'sophia_zai_hunt_deals') {
    return executeZaiHuntDealsAsync(rawArgs, ctx, deps);
  }
  if (toolName === 'sophia_execute_marketing_campaign') {
    return executeMarketingCampaignAsync(rawArgs, ctx, deps);
  }
  if (toolName === 'sophia_pull_marketing_telemetry') {
    const syncRes = handlePullMarketingTelemetry(rawArgs, ctx);
    if (!syncRes.ok || !ctx.db) {
      return syncRes;
    }
    const b2bVaultDemandSignals = await queryAnonymizedB2bVaultDemandSignals(ctx.db);
    return {
      ok: true,
      data: {
        ...(syncRes.data as Record<string, unknown>),
        b2bVaultDemandSignals,
      },
    };
  }
  if (toolName === 'sophia_run_vlm_5pass_qa_critic') {
    return executeRunVlm5PassQaCriticTool(rawArgs, ctx);
  }
  if (toolName === 'sophia_sign_c2pa_mp4_credentials') {
    return executeSignC2paMp4CredentialsTool(rawArgs, ctx);
  }
  if (toolName === 'sophia_check_byok_balance') {
    return executeCheckByokBalanceTool(rawArgs, ctx);
  }
  if (toolName === 'sophia_check_social_channel_readiness') {
    return executeCheckSocialChannelReadinessTool(rawArgs, ctx);
  }
  if (toolName === 'sophia_sync_master_347_policy_ledger') {
    return executeSyncMaster347PolicyLedgerTool(rawArgs, ctx);
  }
  if (toolName === 'sophia_issue_zai_sovereign_lease' || toolName === 'sophia_sync_zai_sovereign_oracle') {
    return executeSovereignMoatAsyncTool(toolName, rawArgs, ctx);
  }

  return executeSophiaMcpTool(toolName, rawArgs, ctx);
}
