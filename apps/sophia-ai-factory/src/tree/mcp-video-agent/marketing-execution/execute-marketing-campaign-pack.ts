/**
 * Sophia Cloud Marketing Execution — Campaign Pack Compiler
 *
 * Compiles a human-approved ZAi Marketing Kit campaign into:
 * - 1-Long (1920x1080) + 3-Short (1080x1920) De-AI video production pack with 5-axis pre-score
 * - HyperFrames 60fps Apache-2.0 motion blocks bound to verified claim SHA-256
 * - 3-arm UCB1 multi-armed bandit hook experiment with <4KB Micro-Bridge / 302 routing URLs
 * - Dual-Read GEO hub assets (/review, /compare, /best, /deals + /md companions)
 * - 12-locale buyer prime-time staggered schedule
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/marketing-execution/execute-marketing-campaign-pack
 */

import { SOPHIA_BASE_URL } from '@/seed/aeo/ground-truth-catalog';
import {
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import {
  resolveGeoReviewPage,
  sanitizeGeoSlug,
  verifyIncomingZaiProvenanceSeal,
  type IncomingHumanApprovalProof,
} from '@/tree/affiliate/geo-landing';
import {
  BASE62_TRACKING_LINK_ID_RE,
  extractCreatorAffiliateParamsFromUrl,
} from '@/tree/affiliate/tracking-link-d1-bridge';
import { computeGeoPrimeStaggerSchedule } from '@/tree/publishing/viral-distribution/geo-prime-stagger-scheduler';
import { buildSaasPlatformRoutingPlan } from '@/tree/video/batch-matrix';
import { DEFAULT_ROOM_TONE_DBFS } from '@/tree/video/commercial-spine';
import { C2PA_JUMBF_UUID_HEX } from '../wave26-deai-tools';
import {
  HYPERFRAMES_STAGE_GROUND_HEX,
  validateHyperFramesVectorSeamLedger,
  validateVertical916SafeZoneBox,
  type HyperFramesVectorSeam,
  type SafeZoneBox,
} from '../agency-director';
import type { McpToolCallContext } from '../mcp-protocol-types';
import type { ToolExecutionResult } from '../mcp-tool-handlers';
import {
  ExecuteMarketingCampaignInputSchema,
  detectBannedHypePhrase,
  validateDirectBrandNetwork,
  type AuthoredCreativeOverrides,
  type MarketingRoutingMode,
} from './marketing-execution-schemas';

function sanitizeSubId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || 'sophia_campaign';
}

interface ConversionPreScore {
  readonly score: number;
  readonly grade: 'A' | 'B';
  readonly axes: {
    readonly hookVelocity: number;
    readonly liveUiProof: number;
    readonly pacingFit: number;
    readonly offerClarity: number;
    readonly trustVoice: number;
  };
}

function computeDeterministicPreScore(params: {
  readonly hookText: string;
  readonly spokenTranscript: string;
  readonly vanityCoupon: string;
  readonly hasVerifiedEvidence: boolean;
}): ConversionPreScore {
  const { hookText, spokenTranscript, vanityCoupon, hasVerifiedEvidence } = params;
  const lower = spokenTranscript.toLowerCase();
  const hookWords = hookText.trim().split(/\s+/).filter(Boolean).length;

  const hookVelocity = hookWords >= 4 && hookWords <= 24 ? 19 : 16;
  const liveUiProof = /screen|demo|click|dashboard|màn hình|thực tế|giao diện/i.test(lower) ? 19 : 16;
  const pacingFit = 18;
  const offerClarity = lower.includes(vanityCoupon.toLowerCase()) ? 19 : 16;
  const trustVoice = hasVerifiedEvidence ? 19 : 15;

  const score = Math.min(99, hookVelocity + liveUiProof + pacingFit + offerClarity + trustVoice);
  const grade: 'A' | 'B' = score >= 85 ? 'A' : 'B';

  return {
    score,
    grade,
    axes: { hookVelocity, liveUiProof, pacingFit, offerClarity, trustVoice },
  };
}

function buildRoutingUrl(params: {
  readonly routingMode: MarketingRoutingMode;
  readonly geoSlug: string;
  readonly geoLocale: 'vi' | 'en';
  readonly armSubId: string;
  readonly coupon: string;
  readonly trackingLinkId?: string | null;
  readonly creatorAffiliateParams?: ReadonlyArray<readonly [string, string]>;
}): string {
  const {
    routingMode,
    geoSlug,
    geoLocale,
    armSubId,
    coupon,
    trackingLinkId,
    creatorAffiliateParams,
  } = params;
  const encodedSub = encodeURIComponent(armSubId);
  const validTrackId =
    trackingLinkId && BASE62_TRACKING_LINK_ID_RE.test(trackingLinkId) ? trackingLinkId : null;

  if (validTrackId) {
    if (routingMode === 'direct_302_bypass') {
      return `${SOPHIA_BASE_URL}/api/track/${validTrackId}?sub_id=${encodedSub}&mode=direct_302_bypass`;
    }
    if (routingMode === 'geo_review_presell') {
      return `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}?track=${validTrackId}&sub_id=${encodedSub}`;
    }
    return `${SOPHIA_BASE_URL}/api/track/${validTrackId}?sub_id=${encodedSub}&mode=coupon_micro_bridge&coupon=${encodeURIComponent(coupon)}`;
  }

  const creatorQuerySuffix =
    creatorAffiliateParams && creatorAffiliateParams.length > 0
      ? `&${creatorAffiliateParams.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`
      : '';

  if (routingMode === 'direct_302_bypass') {
    return `${SOPHIA_BASE_URL}/api/track/${geoSlug}?sub_id=${encodedSub}&mode=direct_302_bypass${creatorQuerySuffix}`;
  }
  if (routingMode === 'geo_review_presell') {
    return `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}?sub_id=${encodedSub}${creatorQuerySuffix}`;
  }
  return `${SOPHIA_BASE_URL}/api/track/${geoSlug}?sub_id=${encodedSub}&mode=coupon_micro_bridge&coupon=${encodeURIComponent(coupon)}${creatorQuerySuffix}`;
}

function buildDefaultEthicalHooks(params: {
  readonly brandName: string;
  readonly coupon: string;
  readonly primaryClaim: string;
  readonly isVi: boolean;
}): readonly { readonly angle: string; readonly hook: string }[] {
  const { brandName, coupon, primaryClaim, isVi } = params;
  return [
    {
      angle: 'pain_switch',
      hook: isVi
        ? `Ngừng làm thủ công: ${brandName} xử lý quy trình này nhanh hơn — ${primaryClaim}`
        : `Stop manual busywork: ${brandName} streamlines this workflow — ${primaryClaim}`,
    },
    {
      angle: 'live_ui_speedrun',
      hook: isVi
        ? `Xem màn hình thật 30 giây trong ${brandName}: chứng minh trực tiếp từng thao tác.`
        : `Watch this 30-second live UI screen demo inside ${brandName}: real clicks, zero fluff.`,
    },
    {
      angle: 'partner_coupon_roi',
      hook: isVi
        ? `Mẹo tiết kiệm với mã đối tác ${coupon} khi dùng thử ${brandName} chính thức.`
        : `Smart savings breakdown: apply partner code ${coupon} before starting ${brandName}.`,
    },
  ];
}

type CreativeSource = 'claude_code_director_override' | 'sophia_verified_template';

function buildVideoProductionSlots(params: {
  readonly brandName: string;
  readonly productUrl: string;
  readonly coupon: string;
  readonly subBase: string;
  readonly locale: GlobalVideoLocale;
  readonly primaryClaim: { readonly claim: string; readonly evidenceSha256: string; readonly sourceUrl: string };
  readonly hooks: readonly string[];
  readonly slotOverrides?: AuthoredCreativeOverrides['slots'];
}) {
  const { brandName, productUrl, coupon, subBase, locale, primaryClaim, hooks, slotOverrides } = params;
  const langSpec = GLOBAL_VIDEO_LANGUAGE_SPECS[locale];
  const isVi = locale === 'vi';
  const overrideBySlot = new Map((slotOverrides ?? []).map((item) => [item.slotId, item]));

  const slotConfigs = [
    {
      slotId: 'long_01' as const,
      format: '16:9' as const,
      resolution: '1920x1080' as const,
      platform: 'youtube_long' as const,
      targetDurationSec: 105,
      subId: `${subBase}_yt_long`,
      hook: hooks[0],
      angle: isVi
        ? 'Hướng dẫn thực chiến màn hình thật + bằng chứng xác thực'
        : 'End-to-end live screen walkthrough + verified evidence breakdown',
    },
    {
      slotId: 'short_01' as const,
      format: '9:16' as const,
      resolution: '1080x1920' as const,
      platform: 'youtube_shorts_tiktok_reels' as const,
      targetDurationSec: 38,
      subId: `${subBase}_ab_h1`,
      hook: hooks[0],
      angle: isVi ? 'Pain-Switch: Chuyển đổi quy trình thực tế' : 'Pain-Switch: Real workflow shift',
    },
    {
      slotId: 'short_02' as const,
      format: '9:16' as const,
      resolution: '1080x1920' as const,
      platform: 'youtube_shorts_tiktok_reels' as const,
      targetDurationSec: 42,
      subId: `${subBase}_ab_h2`,
      hook: hooks[1],
      angle: isVi ? 'Live-UI Speedrun: Quay màn hình thao tác thật' : 'Live-UI Speedrun: Screen capture proof',
    },
    {
      slotId: 'short_03' as const,
      format: '9:16' as const,
      resolution: '1080x1920' as const,
      platform: 'youtube_shorts_tiktok_reels' as const,
      targetDurationSec: 45,
      subId: `${subBase}_ab_h3`,
      hook: hooks[2],
      angle: isVi ? 'Partner-Coupon ROI: Minh bạch chi phí & mã ưu đãi' : 'Partner-Coupon ROI: Transparent pricing & code',
    },
  ];

  return slotConfigs.map((cfg) => {
    const override = overrideBySlot.get(cfg.slotId);
    const hasOverride = Boolean(
      override &&
        (override.spokenHook !== undefined ||
          override.fullTranscript !== undefined ||
          override.cta !== undefined ||
          (override.brollVisualPrompts !== undefined && override.brollVisualPrompts.length > 0)),
    );
    const creativeSource: CreativeSource = hasOverride
      ? 'claude_code_director_override'
      : 'sophia_verified_template';

    const resolvedHook = override?.spokenHook ?? cfg.hook;
    const defaultTranscript = isVi
      ? `${resolvedHook} Đây là màn hình thực tế trên dashboard ${brandName}: ${primaryClaim.claim}. Bạn có thể kiểm chứng và dùng mã đối tác ${coupon} ${langSpec.spokenLinkPhrase} (${productUrl}).`
      : `${resolvedHook} Here is the live screen demo on the ${brandName} dashboard: ${primaryClaim.claim}. Verify it yourself and apply partner code ${coupon} ${langSpec.spokenLinkPhrase} (${productUrl}).`;
    const spokenTranscript = override?.fullTranscript ?? defaultTranscript;

    const conversionPreScore = computeDeterministicPreScore({
      hookText: resolvedHook,
      spokenTranscript,
      vanityCoupon: coupon,
      hasVerifiedEvidence: true,
    });

    return {
      slotId: cfg.slotId,
      format: cfg.format,
      resolution: cfg.resolution,
      platform: cfg.platform,
      targetDurationSec: cfg.targetDurationSec,
      subId: cfg.subId,
      angle: cfg.angle,
      creativeSource,
      hook: resolvedHook,
      vanityCoupon: coupon,
      ...(override?.cta !== undefined ? { cta: override.cta } : {}),
      ...(override?.brollVisualPrompts !== undefined
        ? { brollVisualPrompts: override.brollVisualPrompts }
        : {}),
      verifiedClaimRef: {
        claim: primaryClaim.claim,
        evidenceSha256: primaryClaim.evidenceSha256,
        sourceUrl: primaryClaim.sourceUrl,
      },
      spokenTranscript,
      conversionPreScore,
    };
  });
}

function findFirstHypeError(
  entries: readonly { readonly name: string; readonly value: string | undefined }[],
): string | null {
  for (const entry of entries) {
    if (!entry.value) continue;
    const hype = detectBannedHypePhrase(entry.value);
    if (hype) {
      return `Rejected manipulative hype phrase "${hype}" inside ${entry.name}.`;
    }
  }
  return null;
}

function validateAuthoredCreativeOverridesHype(
  overrides: AuthoredCreativeOverrides | undefined,
): string | null {
  if (!overrides) return null;
  const entries: { readonly name: string; readonly value: string | undefined }[] = [];

  for (const slot of overrides.slots ?? []) {
    const prefix = `authoredCreativeOverrides.slots[${slot.slotId}]`;
    entries.push(
      { name: `${prefix}.spokenHook`, value: slot.spokenHook },
      { name: `${prefix}.fullTranscript`, value: slot.fullTranscript },
      { name: `${prefix}.cta`, value: slot.cta },
    );
    for (const prompt of slot.brollVisualPrompts ?? []) {
      entries.push({ name: `${prefix}.brollVisualPrompts`, value: prompt });
    }
  }

  const kinetic = overrides.hyperframesKineticCopy;
  if (kinetic) {
    entries.push(
      { name: 'authoredCreativeOverrides.hyperframesKineticCopy.hookBannerText', value: kinetic.hookBannerText },
      { name: 'authoredCreativeOverrides.hyperframesKineticCopy.proofCalloutText', value: kinetic.proofCalloutText },
      { name: 'authoredCreativeOverrides.hyperframesKineticCopy.couponToastText', value: kinetic.couponToastText },
    );
  }

  return findFirstHypeError(entries);
}

function validateCampaignHypeGuards(params: {
  readonly verifiedClaims: readonly { readonly claim: string }[];
  readonly hookVariants?: readonly string[];
  readonly disclosureText: string;
  readonly authoredCreativeOverrides?: AuthoredCreativeOverrides;
}): string | null {
  for (const item of params.verifiedClaims) {
    const hype = detectBannedHypePhrase(item.claim);
    if (hype) {
      return `Rejected manipulative hype phrase "${hype}" inside verifiedClaims. Only verifiable factual claims are allowed.`;
    }
  }
  for (const hook of params.hookVariants ?? []) {
    const hype = detectBannedHypePhrase(hook);
    if (hype) {
      return `Rejected manipulative hype phrase "${hype}" inside hookVariants. Remove hype claims to protect creator trust.`;
    }
  }
  const disclosureHype = detectBannedHypePhrase(params.disclosureText);
  if (disclosureHype) {
    return `Rejected manipulative hype phrase "${disclosureHype}" inside disclosureText.`;
  }
  return validateAuthoredCreativeOverridesHype(params.authoredCreativeOverrides);
}

function buildHyperframesMotionPack(params: {
  readonly brandName: string;
  readonly coupon: string;
  readonly primaryClaim: { readonly claim: string; readonly evidenceSha256: string; readonly sourceUrl: string };
  readonly isVi: boolean;
  readonly kineticCopy?: AuthoredCreativeOverrides['hyperframesKineticCopy'];
}) {
  const { brandName, coupon, primaryClaim, isVi, kineticCopy } = params;
  const hasKineticOverride = Boolean(
    kineticCopy &&
      (kineticCopy.hookBannerText !== undefined ||
        kineticCopy.proofCalloutText !== undefined ||
        kineticCopy.couponToastText !== undefined),
  );
  const creativeSource: CreativeSource = hasKineticOverride
    ? 'claude_code_director_override'
    : 'sophia_verified_template';

  return {
    engine: 'hyperframes' as const,
    license: 'Apache-2.0' as const,
    fps: 60 as const,
    presetId: 'hf_marketing_campaign_proof_60fps' as const,
    longCanvas: '1920x1080' as const,
    shortCanvas: '1080x1920' as const,
    stageGroundHex: HYPERFRAMES_STAGE_GROUND_HEX,
    creativeSource,
    ...(kineticCopy ? { hyperframesKineticCopy: kineticCopy } : {}),
    blocks: [
      {
        blockId: 'hook_kinetic_banner' as const,
        durationSec: 3,
        safeZoneBox: { x: 48, y: 288, width: 800, height: 200 } satisfies SafeZoneBox,
        creativeSource: kineticCopy?.hookBannerText ? ('claude_code_director_override' as const) : ('sophia_verified_template' as const),
        ...(kineticCopy?.hookBannerText ? { authoredText: kineticCopy.hookBannerText } : {}),
        purpose:
          kineticCopy?.hookBannerText ??
          (isVi
            ? `Mở đầu 3 giây kinetic headline cho ${brandName}`
            : `3s kinetic headline opener for ${brandName}`),
      },
      {
        blockId: 'verified_claim_proof_card' as const,
        durationSec: 6,
        safeZoneBox: { x: 48, y: 520, width: 800, height: 320 } satisfies SafeZoneBox,
        evidenceSha256: primaryClaim.evidenceSha256,
        sourceUrl: primaryClaim.sourceUrl,
        claim: primaryClaim.claim,
        purpose: isVi
          ? `Thẻ bằng chứng xác thực gắn SHA-256 (${primaryClaim.evidenceSha256.slice(0, 12)})`
          : `Verified claim proof card bound to SHA-256 (${primaryClaim.evidenceSha256.slice(0, 12)})`,
      },
      {
        blockId: 'live_ui_callout_zoom' as const,
        durationSec: 12,
        safeZoneBox: { x: 48, y: 420, width: 820, height: 640 } satisfies SafeZoneBox,
        creativeSource: kineticCopy?.proofCalloutText ? ('claude_code_director_override' as const) : ('sophia_verified_template' as const),
        ...(kineticCopy?.proofCalloutText ? { authoredText: kineticCopy.proofCalloutText } : {}),
        purpose:
          kineticCopy?.proofCalloutText ??
          (isVi
            ? 'Zoom màn hình UI thật 1.85x + chỉ dẫn từng thao tác'
            : '1.85x live UI zoom + step-by-step callout overlay'),
      },
      {
        blockId: 'coupon_lower_third_toast' as const,
        durationSec: 7,
        safeZoneBox: { x: 48, y: 1220, width: 800, height: 200 } satisfies SafeZoneBox,
        vanityCoupon: coupon,
        creativeSource: kineticCopy?.couponToastText ? ('claude_code_director_override' as const) : ('sophia_verified_template' as const),
        ...(kineticCopy?.couponToastText ? { authoredText: kineticCopy.couponToastText } : {}),
        purpose:
          kineticCopy?.couponToastText ??
          (isVi
            ? `Thẻ mã ưu đãi ${coupon} kèm chỉ dẫn bình luận ghim`
            : `Vanity coupon lower-third toast (${coupon}) with pinned comment pointer`),
      },
    ],
  };
}

function buildUcb1HookExperiment(params: {
  readonly routingMode: MarketingRoutingMode;
  readonly subBase: string;
  readonly geoSlug: string;
  readonly geoLocale: 'vi' | 'en';
  readonly coupon: string;
  readonly defaultHooks: readonly { readonly angle: string; readonly hook: string }[];
  readonly resolvedThreeHooks: readonly [string, string, string];
  readonly reserveHookVariants: readonly string[];
  readonly trackingLinkId?: string | null;
  readonly creatorAffiliateParams?: ReadonlyArray<readonly [string, string]>;
}) {
  const {
    routingMode,
    subBase,
    geoSlug,
    geoLocale,
    coupon,
    defaultHooks,
    resolvedThreeHooks,
    reserveHookVariants,
    trackingLinkId,
    creatorAffiliateParams,
  } = params;
  const armSuffixes = ['_ab_h1', '_ab_h2', '_ab_h3'] as const;
  return {
    algorithm: 'UCB1' as const,
    explorationConstant: 1.414 as const,
    cullThresholdImpressions: 200 as const,
    routingMode,
    arms: armSuffixes.map((suffix, idx) => {
      const armSubId = `${subBase}${suffix}`;
      return {
        armSuffix: suffix,
        variantId: `hook_${idx + 1}`,
        subId: armSubId,
        angle: defaultHooks[idx].angle,
        hookText: resolvedThreeHooks[idx],
        routingUrl: buildRoutingUrl({
          routingMode,
          geoSlug,
          geoLocale,
          armSubId,
          coupon,
          trackingLinkId,
          creatorAffiliateParams,
        }),
      };
    }),
    reserveHookVariants,
  };
}

function buildGeoHubAssets(geoSlug: string, geoLocale: 'vi' | 'en') {
  const reviewPage = resolveGeoReviewPage(geoSlug, { locale: geoLocale });
  return {
    shopifyRequired: false as const,
    locale: geoLocale,
    brandSlug: geoSlug,
    reviewUrl: `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}`,
    reviewMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/review/${geoSlug}/md`,
    compareUrl: `${SOPHIA_BASE_URL}/${geoLocale}/compare/${reviewPage.relatedCompareSlug}`,
    compareMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/compare/${reviewPage.relatedCompareSlug}/md`,
    bestCategoryUrl: `${SOPHIA_BASE_URL}/${geoLocale}/best/${reviewPage.relatedCategorySlug}`,
    bestCategoryMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/best/${reviewPage.relatedCategorySlug}/md`,
    dealsNicheUrl: `${SOPHIA_BASE_URL}/${geoLocale}/deals/${reviewPage.relatedDealsSlug}`,
    dealsNicheMarkdownUrl: `${SOPHIA_BASE_URL}/${geoLocale}/deals/${reviewPage.relatedDealsSlug}/md`,
  };
}

function buildWave26CampaignMetadata(
  brandName: string,
  geoLocale: 'vi' | 'en',
  claimText: string,
) {
  return {
    b2bLinkedIn1x1Plan: buildSaasPlatformRoutingPlan({
      productName: brandName,
      locale: geoLocale,
      productDescription: claimText,
    }),
    deAiAudioAndC2paProfile: {
      voiceEngineDefault: 'eleven_v4_turbo_or_infinity_voices' as const,
      roomToneBedDbfs: DEFAULT_ROOM_TONE_DBFS,
      dspProfile: 'organic_iphone_ugc_room' as const,
      c2paJumbfUuid: C2PA_JUMBF_UUID_HEX,
      c2paPipelineStageRequired: 'post_ffmpeg_final' as const,
    },
  };
}

function parseHumanApprovalProofForSeal(
  humanApprovalProof: string,
  fallbackIso: string,
): IncomingHumanApprovalProof {
  const byMatch = /approvedBy=([^;]+)/i.exec(humanApprovalProof);
  const atMatch = /approvedAt=([^;]+)/i.exec(humanApprovalProof);
  const refMatch = /ref=([^;]+)/i.exec(humanApprovalProof);
  if (byMatch?.[1] && atMatch?.[1]) {
    return {
      approvedBy: byMatch[1].trim(),
      approvedAt: atMatch[1].trim(),
      approvalRef: refMatch?.[1]?.trim() || null,
    };
  }
  return {
    approvedBy: humanApprovalProof.trim(),
    approvedAt: fallbackIso,
    approvalRef: null,
  };
}

function buildHyperFramesSeamAndSafeZoneAudits(
  hyperframesMotionPack: ReturnType<typeof buildHyperframesMotionPack>,
) {
  const vectorSeams: readonly HyperFramesVectorSeam[] = [
    {
      fromBeatId: hyperframesMotionPack.blocks[0].blockId,
      toBeatId: hyperframesMotionPack.blocks[1].blockId,
      exitAxis: 'y',
      exitSign: 1,
      entryAxis: 'y',
      entrySign: 1,
      hasCausalClickOrChapterBreak: true,
    },
    {
      fromBeatId: hyperframesMotionPack.blocks[1].blockId,
      toBeatId: hyperframesMotionPack.blocks[2].blockId,
      exitAxis: 'z',
      exitSign: 1,
      entryAxis: 'z',
      entrySign: 1,
      hasCausalClickOrChapterBreak: true,
    },
    {
      fromBeatId: hyperframesMotionPack.blocks[2].blockId,
      toBeatId: hyperframesMotionPack.blocks[3].blockId,
      exitAxis: 'y',
      exitSign: 1,
      entryAxis: 'y',
      entrySign: 1,
      hasCausalClickOrChapterBreak: true,
    },
  ];
  const hyperframesVectorSeamAudit = validateHyperFramesVectorSeamLedger(vectorSeams);

  const safeZoneBlocks = hyperframesMotionPack.blocks.map((block) => ({
    blockId: block.blockId,
    box: block.safeZoneBox,
    validation: validateVertical916SafeZoneBox(block.safeZoneBox, 1080, 1920),
  }));
  const vertical916SafeZoneAudit = {
    ok: safeZoneBlocks.every((item) => item.validation.ok),
    frameWidth: 1080 as const,
    frameHeight: 1920 as const,
    stageGroundHex: HYPERFRAMES_STAGE_GROUND_HEX,
    blocks: safeZoneBlocks,
  };

  return { hyperframesVectorSeamAudit, vertical916SafeZoneAudit };
}

function verifyOptionalProvenanceSeal(params: {
  readonly provenanceSeal: Parameters<typeof verifyIncomingZaiProvenanceSeal>[0] | undefined;
  readonly campaignId: string;
  readonly verifiedClaims: Parameters<typeof verifyIncomingZaiProvenanceSeal>[1]['verifiedClaims'];
  readonly humanApprovalProof: string;
}):
  | {
      readonly ok: true;
      readonly verification?: {
        readonly verified: true;
        readonly schema: 'zai.provenance_seal.v1';
        readonly evidenceMerkleRoot: string;
        readonly compositeSealSha256: string;
      };
    }
  | { readonly ok: false; readonly message: string } {
  const { provenanceSeal, campaignId, verifiedClaims, humanApprovalProof } = params;
  if (!provenanceSeal) {
    return { ok: true };
  }
  if (provenanceSeal.campaignId.trim() !== campaignId.trim()) {
    return {
      ok: false,
      message: 'Merkle provenance seal campaignId does not match request campaignId.',
    };
  }
  const sealCheck = verifyIncomingZaiProvenanceSeal(provenanceSeal, {
    verifiedClaims,
    humanApprovalProof: parseHumanApprovalProofForSeal(
      humanApprovalProof,
      provenanceSeal.sealedAtIso,
    ),
  });
  if (!sealCheck.valid) {
    return {
      ok: false,
      message: `Merkle provenance seal verification failed (${sealCheck.reason}).`,
    };
  }
  return {
    ok: true,
    verification: {
      verified: true,
      schema: provenanceSeal.schema,
      evidenceMerkleRoot: provenanceSeal.evidenceMerkleRoot,
      compositeSealSha256: provenanceSeal.compositeSealSha256,
    },
  };
}

function resolveValidTrackingLinkId(trackingLinkId?: string | null): string | null {
  return trackingLinkId && BASE62_TRACKING_LINK_ID_RE.test(trackingLinkId)
    ? trackingLinkId
    : null;
}

export function handleExecuteMarketingCampaign(
  rawArgs: unknown,
  ctx: McpToolCallContext,
  options?: { readonly trackingLinkId?: string | null },
): ToolExecutionResult {
  const parsed = ExecuteMarketingCampaignInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid marketing campaign parameters',
    };
  }

  const {
    schemaVersion,
    campaignId,
    dealSlug,
    brandName,
    productUrl,
    network,
    humanApprovalProof,
    disclosureText,
    verifiedClaims,
    hookVariants,
    authoredCreativeOverrides,
    provenanceSeal,
    vanityCoupon,
    routingMode,
    byokRenderBudgetCeilingUsd,
    locale,
    nowUnixSec,
  } = parsed.data;

  const networkCheck = validateDirectBrandNetwork(network);
  if (!networkCheck.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: networkCheck.message };
  }

  const hypeError = validateCampaignHypeGuards({
    verifiedClaims,
    hookVariants,
    disclosureText,
    authoredCreativeOverrides,
  });
  if (hypeError) {
    return { ok: false, code: 'INVALID_PARAMS', message: hypeError };
  }

  const provenanceResult = verifyOptionalProvenanceSeal({
    provenanceSeal,
    campaignId,
    verifiedClaims,
    humanApprovalProof,
  });
  if (!provenanceResult.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: provenanceResult.message };
  }
  const provenanceVerification = provenanceResult.verification;

  const isVi = locale === 'vi';
  const subBase = sanitizeSubId(dealSlug ?? campaignId);
  const coupon = vanityCoupon ?? 'PARTNER20';
  const primaryClaim = verifiedClaims[0];
  const defaultHooks = buildDefaultEthicalHooks({
    brandName,
    coupon,
    primaryClaim: primaryClaim.claim,
    isVi,
  });

  const resolvedThreeHooks: readonly [string, string, string] = [
    hookVariants?.[0] ?? defaultHooks[0].hook,
    hookVariants?.[1] ?? defaultHooks[1].hook,
    hookVariants?.[2] ?? defaultHooks[2].hook,
  ];

  const geoLocale: 'vi' | 'en' = isVi ? 'vi' : 'en';
  const geoSlug = sanitizeGeoSlug(dealSlug ?? '') || sanitizeGeoSlug(brandName) || 'saas-offer';

  const primeSchedule = computeGeoPrimeStaggerSchedule({
    videoLocale: locale,
    nowUnixSec: nowUnixSec ?? Math.floor(Date.now() / 1000),
    seedKey: `${ctx.ownerId}:mkt_campaign:${campaignId}`,
  });

  const slots = buildVideoProductionSlots({
    brandName,
    productUrl,
    coupon,
    subBase,
    locale,
    primaryClaim,
    hooks: resolvedThreeHooks,
    slotOverrides: authoredCreativeOverrides?.slots,
  });

  const packCreativeSource: CreativeSource = slots.some(
    (slot) => slot.creativeSource === 'claude_code_director_override',
  )
    ? 'claude_code_director_override'
    : 'sophia_verified_template';

  const hyperframesMotionPack = buildHyperframesMotionPack({
    brandName,
    coupon,
    primaryClaim,
    isVi,
    kineticCopy: authoredCreativeOverrides?.hyperframesKineticCopy,
  });

  const { hyperframesVectorSeamAudit, vertical916SafeZoneAudit } =
    buildHyperFramesSeamAndSafeZoneAudits(hyperframesMotionPack);

  const campaignCreativeSource: CreativeSource =
    packCreativeSource === 'claude_code_director_override' ||
    hyperframesMotionPack.creativeSource === 'claude_code_director_override'
      ? 'claude_code_director_override'
      : 'sophia_verified_template';

  const validTrackingLinkId = resolveValidTrackingLinkId(options?.trackingLinkId);
  const creatorAffiliateParams = extractCreatorAffiliateParamsFromUrl(productUrl);

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      schemaVersion,
      campaignId,
      dealSlug: dealSlug ?? geoSlug,
      brandName,
      productUrl,
      ...(validTrackingLinkId ? { trackingLinkId: validTrackingLinkId } : {}),
      network: networkCheck.network,
      settlementModel: 'brand_direct_to_creator' as const,
      payoutHandledBySophia: false as const,
      shopifyRequired: false as const,
      creativeSource: campaignCreativeSource,
      humanApprovalProof,
      disclosureText,
      routingMode,
      byokRenderBudgetCeilingUsd,
      ...(provenanceVerification ? { provenanceVerification } : {}),
      locale,
      verifiedClaimCount: verifiedClaims.length,
      verifiedClaims,
      videoProductionPack: {
        packRatio: '1_long_3_short' as const,
        longResolution: '1920x1080' as const,
        shortResolution: '1080x1920' as const,
        vanityCoupon: coupon,
        locale,
        creativeSource: packCreativeSource,
        slots,
      },
      hyperframesMotionPack,
      hyperframesVectorSeamAudit,
      vertical916SafeZoneAudit,
      ucb1HookExperiment: buildUcb1HookExperiment({
        routingMode,
        subBase,
        geoSlug,
        geoLocale,
        coupon,
        defaultHooks,
        resolvedThreeHooks,
        reserveHookVariants: hookVariants ? hookVariants.slice(3) : [],
        trackingLinkId: validTrackingLinkId,
        creatorAffiliateParams,
      }),
      geoHubAssets: buildGeoHubAssets(geoSlug, geoLocale),
      primeSchedule,
      ...buildWave26CampaignMetadata(brandName, geoLocale, primaryClaim.claim),
    },
  };
}
