/**
 * 7-Niche B2B SaaS Stack Adjacency Cross-Sell Matrix & Planner.
 *
 * Maps each of the 7 CuratedSaasNiche layers to an ordered 3-step cross-sell sequence
 * (Day 3 Immediate Workflow Multiplier, Day 7 Adjacent Revenue/Automation Layer,
 * Day 14 4K Product Video & Marketing Automation Spotlight including Sophia AI Factory).
 *
 * Enforces GDPR/CAN-SPAM drip discipline:
 * - Drip mode schedules ONLY for Double-Opt-In verified leads (`consentVerified === true`,
 *   `unsubscribedAt === null`) in `tier_a_whale` or `tier_b_pro`.
 * - `tier_c_hobby` receives zero marketing cross-sell drips (transactional TCO + explicit alerts only).
 * - Excludes any tool already in `watchedSlugs` and excludes intermediary networks.
 *
 * Layer: tree/affiliate/b2b-vault (imports sibling tree only)
 * @module tree/affiliate/b2b-vault/b2b-stack-adjacency
 */

import {
  CURATED_SAAS_DIRECTORY,
  getCuratedSaasProgramBySlug,
  isIntermediaryNetwork,
  type CuratedSaasNiche,
  type CuratedSaasProgram,
} from '../offers/curated-saas-directory';
import type { RoiLeadTier } from '../geo-landing/geo-roi-calculator';
import { evaluateSparseDataGrowthGate } from '@/tree/growth/sparse-data-growth-guard';
import {
  seededRandom,
  selectHookWithThompsonSampling,
  type ThompsonHookArm,
} from '../optimization/thompson-sampling-optimizer';
import { isS2sSignupLockNetwork } from '../zai-radar/zai-economics-engine';
import type { ZaiNetworkSlug } from '../zai-radar/zai-radar-types';
import type { ZaiMaster347LiveOverlay } from '../zai-radar/zai-policy-history-ledger';

export type CrossSellStage = 1 | 2 | 3;

export type CrossSellSelectionRegime =
  | 'deterministic_yield_ranked'
  | 'thompson_sampling_bandit';

export interface CrossSellArmStat {
  readonly impressions: number;
  readonly conversions: number;
  readonly totalRewardCents: number;
  readonly totalCostCents?: number;
}

export interface CrossSellStepBlueprint {
  readonly stage: CrossSellStage;
  readonly delayDays: 3 | 7 | 14;
  readonly roleLabelVi: string;
  readonly roleLabelEn: string;
  readonly rationaleVi: string;
  readonly rationaleEn: string;
  readonly preferredSlugs: readonly string[];
  readonly fallbackNiches: readonly CuratedSaasNiche[];
}

export interface PlannedCrossSellRecommendation {
  readonly stage: CrossSellStage;
  readonly delayDays: 3 | 7 | 14;
  readonly roleLabelVi: string;
  readonly roleLabelEn: string;
  readonly rationaleVi: string;
  readonly rationaleEn: string;
  readonly program: CuratedSaasProgram;
  readonly selectionRegime: CrossSellSelectionRegime;
  readonly riskAdjustedYieldScore: number;
}

export interface PlanAdjacentCrossSellInput {
  readonly primaryNiche: CuratedSaasNiche;
  readonly watchedSlugs: readonly string[];
  readonly leadTier: RoiLeadTier;
  readonly consentVerified: boolean;
  readonly unsubscribedAt: string | null;
  /**
   * 'drip' enforces Double Opt-In + Whale/Pro tier gate.
   * 'permalink_preview' returns up to 3 public complementary tools for /s/[scenarioId].
   */
  readonly mode?: 'drip' | 'permalink_preview';
  readonly liveOverlays?: Readonly<Record<string, ZaiMaster347LiveOverlay>>;
  readonly shavingBlockedDomains?: ReadonlySet<string>;
  readonly armStatsBySlug?: Readonly<Record<string, CrossSellArmStat>>;
  readonly monthlyVerifiedConversions?: number;
  readonly accountAgeDays?: number;
  readonly deterministicSeed?: number;
}

const DAY_14_SPOTLIGHT_STEP: CrossSellStepBlueprint = {
  stage: 3,
  delayDays: 14,
  roleLabelVi: 'Ngày 14 • Tự Động Hóa Video 4K & Tăng Trưởng',
  roleLabelEn: 'Day 14 • 4K Product Video & Marketing Automation Spotlight',
  rationaleVi: 'Mở rộng kênh chuyển đổi bằng bộ video 4K BYOK (1-Long + 3-Short) với kiểm định đa phương thức và Dual-Read GEO.',
  rationaleEn: 'Compound inbound B2B pipeline with 4K BYOK product walkthroughs (1-Long + 3-Short) and Dual-Read GEO review hubs.',
  preferredSlugs: ['sophia-ai-factory', 'opusclip', 'submagic', 'beehiiv'],
  fallbackNiches: ['ai_video', 'marketing_seo'],
};

export const ADJACENT_CROSS_SELL_MATRIX: Readonly<
  Record<CuratedSaasNiche, readonly [CrossSellStepBlueprint, CrossSellStepBlueprint, CrossSellStepBlueprint]>
> = {
  analytics_data: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Chuyển Đổi',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đồng bộ dữ liệu attribution trực tiếp vào hệ thống automation để kích hoạt cảnh báo ROAS tức thì.',
      rationaleEn: 'Pipe verified attribution events into automated workflows for instant ROAS leak alerts.',
      preferredSlugs: ['make', 'activepieces', 'dub'],
      fallbackNiches: ['automation', 'analytics_data'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Doanh Thu & Phễu Đối Tác',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Partner Layer',
      rationaleVi: 'Biến lưu lượng đã đo lường thành doanh thu định kỳ qua outbound B2B và chương trình giới thiệu trực tiếp.',
      rationaleEn: 'Convert attributed demand into recurring revenue via B2B outbound and direct partner referrals.',
      preferredSlugs: ['lemlist', 'rewardful', 'refgrow', 'cal'],
      fallbackNiches: ['crm_sales', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  crm_sales: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Chuyển Đổi',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Tự động hóa lịch hẹn, đồng bộ lead và theo dõi chuyển đổi không cần thao tác tay.',
      rationaleEn: 'Automate lead routing, booking handoffs, and webhook triggers across your sales pipeline.',
      preferredSlugs: ['make', 'cal', 'tally', 'activepieces'],
      fallbackNiches: ['automation', 'crm_sales'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Đo Lường & Nuôi Dưỡng B2B',
      roleLabelEn: 'Day 7 • Adjacent Attribution & Nurture Layer',
      rationaleVi: 'Gắn link đo lường sạch và newsletter chuyên sâu để giữ chân buyer B2B dài hạn.',
      rationaleEn: 'Add clean link attribution and owned B2B newsletters so high-intent buyers stay in your ecosystem.',
      preferredSlugs: ['dub', 'beehiiv', 'cometly', 'demio'],
      fallbackNiches: ['analytics_data', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  marketing_seo: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Nội Dung',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đo lường chính xác từng liên kết phân phối và trang đích tăng tốc chuyển đổi.',
      rationaleEn: 'Measure every campaign link cleanly and ship high-converting editorial landing pages faster.',
      preferredSlugs: ['dub', 'framer', 'cometly', 'notion'],
      fallbackNiches: ['analytics_data', 'design_content'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Chốt Sale & Tự Động Hóa',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Automation Layer',
      rationaleVi: 'Kết nối độc giả tự nhiên với phễu đặt lịch B2B và chuỗi tự động hóa đa kênh.',
      rationaleEn: 'Connect organic readers directly into B2B booking pipelines and multi-step workflow automation.',
      preferredSlugs: ['make', 'cal', 'rewardful', 'lemlist'],
      fallbackNiches: ['automation', 'crm_sales'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  ai_video: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Sản Xuất',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Kết hợp giọng đọc AI tự nhiên, phụ đề động và quản trị kịch bản tập trung để xuất bản đều đặn.',
      rationaleEn: 'Pair realistic AI voiceovers, dynamic captions, and centralized script ops for consistent publishing.',
      preferredSlugs: ['submagic', 'elevenlabs', 'opusclip', 'notion'],
      fallbackNiches: ['ai_video', 'design_content'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Phân Phối & Đo Lường Hoa Hồng',
      roleLabelEn: 'Day 7 • Adjacent Distribution & Attribution Layer',
      rationaleVi: 'Đo lường lượt nhấp từ YouTube Shorts/Reels và tự động đẩy nội dung sang bản tin B2B.',
      rationaleEn: 'Track Shorts/Reels conversion clicks cleanly and syndicate video scripts into owned B2B newsletters.',
      preferredSlugs: ['dub', 'beehiiv', 'make', 'rewardful'],
      fallbackNiches: ['analytics_data', 'marketing_seo', 'automation'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  design_content: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Xuất Bản',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đẩy trang đích và tài sản thiết kế trực tiếp vào bản tin sở hữu và hệ thống thu thập lead.',
      rationaleEn: 'Connect landing pages and content systems directly to owned newsletters and lead capture forms.',
      preferredSlugs: ['beehiiv', 'tally', 'framer', 'typefully'],
      fallbackNiches: ['marketing_seo', 'automation'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Đo Lường & Chuyển Đổi B2B',
      roleLabelEn: 'Day 7 • Adjacent Attribution & Revenue Layer',
      rationaleVi: 'Theo dõi hiệu quả chuyển đổi từng bài viết và đồng bộ lead vào lịch hẹn bán hàng.',
      rationaleEn: 'Attribute revenue back to specific content assets and route qualified buyers into sales calendars.',
      preferredSlugs: ['dub', 'cal', 'make', 'refgrow'],
      fallbackNiches: ['analytics_data', 'crm_sales'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  automation: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Dữ Liệu Đầu Vào',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Thu thập dữ liệu B2B chuẩn hóa từ form thông minh và đồng bộ tài liệu vận hành tập trung.',
      rationaleEn: 'Feed structured buyer inputs from smart forms and shared knowledge bases into every workflow.',
      preferredSlugs: ['tally', 'notion', 'cal', 'dub'],
      fallbackNiches: ['design_content', 'crm_sales'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Doanh Thu & Chăm Sóc Khách Hàng',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Retention Layer',
      rationaleVi: 'Biến quy trình tự động hóa thành phễu outbound và bản tin định kỳ tạo doanh thu lặp lại.',
      rationaleEn: 'Turn backend automations into outbound campaigns and recurring B2B newsletters.',
      preferredSlugs: ['lemlist', 'beehiiv', 'rewardful', 'cometly'],
      fallbackNiches: ['crm_sales', 'marketing_seo', 'analytics_data'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  dev_tools: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Tốc Độ Vận Hành Nhóm',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Kết nối tài liệu kỹ thuật, tự động hóa webhook và trang giới thiệu sản phẩm tốc độ cao.',
      rationaleEn: 'Pair engineering velocity with automated webhooks, living docs, and fast product landing pages.',
      preferredSlugs: ['notion', 'activepieces', 'make', 'framer'],
      fallbackNiches: ['design_content', 'automation'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Tăng Trưởng & Phân Phối Sản Phẩm',
      roleLabelEn: 'Day 7 • Adjacent Growth & Distribution Layer',
      rationaleVi: 'Đo lường chuyển đổi từ cộng đồng lập trình viên và triển khai chương trình đối tác trực tiếp.',
      rationaleEn: 'Track developer-to-customer conversion links and launch a direct recurring partner rail.',
      preferredSlugs: ['dub', 'rewardful', 'beehiiv', 'cal'],
      fallbackNiches: ['analytics_data', 'crm_sales', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
};

interface EligibleCandidate {
  readonly program: CuratedSaasProgram;
  readonly preferredIndex: number;
}

export function normalizeProgramDomain(rawDomain: string): string {
  return (
    rawDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  );
}

export function isProgramVetoedByDriftOrShaving(
  program: CuratedSaasProgram,
  liveOverlays?: Readonly<Record<string, ZaiMaster347LiveOverlay>>,
  shavingBlockedDomains?: ReadonlySet<string>,
): boolean {
  const domain = normalizeProgramDomain(program.brandDomain);
  if (!domain) return false;
  if (shavingBlockedDomains?.has(domain)) return true;

  const overlay = liveOverlays?.[domain];
  if (!overlay) return false;

  const decision = String(overlay.decision).toUpperCase();
  const bucket = String(overlay.auditBucket).toLowerCase();
  if (decision === 'REJECT' || decision === 'SKIP') return true;
  if (bucket === 'closed_or_paused' || bucket === 'policy_blocked' || bucket === 'reject') {
    return true;
  }
  return overlay.commissionRatePct === 0;
}

export function computeRiskAdjustedCrossSellYield(
  program: CuratedSaasProgram,
  leadTier: RoiLeadTier,
  preferredIndex: number,
  liveOverlay?: ZaiMaster347LiveOverlay,
): number {
  const effectiveRatePct = liveOverlay?.commissionRatePct ?? program.recurringPct;
  const effectiveCookieDays = liveOverlay?.cookieDays ?? program.cookieDays;
  const monthlyPartnerYieldUsd = Math.max(1, program.verifiedStartingPriceUsd) * (effectiveRatePct / 100);

  let s2sSurvival = 0.85;
  if (isS2sSignupLockNetwork(program.network as ZaiNetworkSlug)) {
    s2sSurvival = 1.0;
  } else if (program.network === 'direct' && effectiveCookieDays >= 60) {
    s2sSurvival = 0.95;
  } else if (effectiveCookieDays <= 7) {
    s2sSurvival = 0.72;
  }

  const tierFit =
    leadTier === 'tier_a_whale'
      ? 1 + Math.min(0.35, program.verifiedStartingPriceUsd / 400)
      : (program.vanityCouponCode ? 1.2 : 1.0) * (program.verifiedStartingPriceUsd <= 49 ? 1.15 : 1.0);

  const curatedOrderBonus =
    preferredIndex >= 0 ? 1 + Math.max(0, 4 - preferredIndex) * 0.03 : 0.9;

  return Number((monthlyPartnerYieldUsd * s2sSurvival * tierFit * curatedOrderBonus).toFixed(4));
}

function hashSeedFromString(raw: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16_777_619);
  }
  return (h >>> 0) || 1;
}

function gatherEligibleCandidates(
  step: CrossSellStepBlueprint,
  excludedSlugs: Set<string>,
  liveOverlays?: Readonly<Record<string, ZaiMaster347LiveOverlay>>,
  shavingBlockedDomains?: ReadonlySet<string>,
): readonly EligibleCandidate[] {
  const isEligible = (p: CuratedSaasProgram | undefined): p is CuratedSaasProgram =>
    Boolean(
      p &&
        !excludedSlugs.has(p.slug.toLowerCase()) &&
        !isIntermediaryNetwork(p.network) &&
        !isProgramVetoedByDriftOrShaving(p, liveOverlays, shavingBlockedDomains),
    );

  const preferred: EligibleCandidate[] = [];
  for (let i = 0; i < step.preferredSlugs.length; i += 1) {
    const slug = step.preferredSlugs[i];
    if (!slug) continue;
    const candidate = getCuratedSaasProgramBySlug(slug);
    if (isEligible(candidate)) {
      preferred.push({ program: candidate, preferredIndex: i });
    }
  }
  if (preferred.length > 0) return preferred;

  const byFallbackNiche: EligibleCandidate[] = [];
  const seen = new Set<string>();
  for (const niche of step.fallbackNiches) {
    for (const p of CURATED_SAAS_DIRECTORY) {
      if (p.niche !== niche || seen.has(p.slug) || !isEligible(p)) continue;
      seen.add(p.slug);
      byFallbackNiche.push({ program: p, preferredIndex: -1 });
    }
  }
  if (byFallbackNiche.length > 0) return byFallbackNiche;

  return CURATED_SAAS_DIRECTORY.filter((p) => isEligible(p)).map((program) => ({
    program,
    preferredIndex: -1,
  }));
}

function selectCandidateForStep(
  candidates: readonly EligibleCandidate[],
  step: CrossSellStepBlueprint,
  input: PlanAdjacentCrossSellInput,
  mode: 'drip' | 'permalink_preview',
): {
  readonly program: CuratedSaasProgram;
  readonly selectionRegime: CrossSellSelectionRegime;
  readonly riskAdjustedYieldScore: number;
} | null {
  if (candidates.length === 0) return null;

  const scored = candidates.map((entry) => {
    const domain = normalizeProgramDomain(entry.program.brandDomain);
    const yieldScore = computeRiskAdjustedCrossSellYield(
      entry.program,
      input.leadTier,
      entry.preferredIndex,
      input.liveOverlays?.[domain],
    );
    return { ...entry, yieldScore };
  });

  const sparseDecision = evaluateSparseDataGrowthGate({
    monthlyVerifiedConversions: input.monthlyVerifiedConversions ?? 0,
    variantImpressions: scored.map((c) => input.armStatsBySlug?.[c.program.slug]?.impressions ?? 0),
    accountAgeDays: input.accountAgeDays,
  });

  if (sparseDecision.allowThompsonSampling && scored.length >= 2) {
    const arms: ThompsonHookArm[] = scored.map((c) => {
      const stats = input.armStatsBySlug?.[c.program.slug];
      return {
        id: c.program.slug,
        name: c.program.name,
        niche: 'saas_global',
        impressions: stats?.impressions ?? 0,
        conversions: stats?.conversions ?? 0,
        totalRewardCents: stats?.totalRewardCents ?? 0,
        totalCostCents: stats?.totalCostCents,
      };
    });
    const useDeterministicRng =
      mode === 'permalink_preview' || input.deterministicSeed !== undefined;
    const rng = useDeterministicRng
      ? seededRandom(
          input.deterministicSeed ??
            hashSeedFromString(`${input.primaryNiche}:${step.stage}`),
        )
      : Math.random;
    const selected = selectHookWithThompsonSampling(arms, rng);
    const matched = scored.find((c) => c.program.slug === selected.selectedArmId) ?? scored[0]!;
    return {
      program: matched.program,
      selectionRegime: 'thompson_sampling_bandit',
      riskAdjustedYieldScore: matched.yieldScore,
    };
  }

  const ranked = [...scored].sort((a, b) => {
    if (b.yieldScore !== a.yieldScore) return b.yieldScore - a.yieldScore;
    return a.program.slug.localeCompare(b.program.slug);
  });
  const top = ranked[0]!;
  return {
    program: top.program,
    selectionRegime: 'deterministic_yield_ranked',
    riskAdjustedYieldScore: top.yieldScore,
  };
}

/**
 * Compute an ordered 3-step cross-sell sequence tailored to the buyer's primary SaaS niche,
 * excluding tools already watched/evaluated, vetoing policy-drifted/shaving programs,
 * and switching between Regime 1 (deterministic risk-adjusted yield) and Regime 2
 * (Thompson Sampling bandit) via the Sparse-Data Growth Guard.
 */
export function planAdjacentSaasCrossSells(
  input: PlanAdjacentCrossSellInput,
): readonly PlannedCrossSellRecommendation[] {
  const mode = input.mode ?? 'drip';

  if (mode === 'drip') {
    if (!input.consentVerified || input.unsubscribedAt !== null) {
      return [];
    }
    if (input.leadTier !== 'tier_a_whale' && input.leadTier !== 'tier_b_pro') {
      return [];
    }
  }

  const excluded = new Set(
    input.watchedSlugs.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  const blueprint =
    ADJACENT_CROSS_SELL_MATRIX[input.primaryNiche] ?? ADJACENT_CROSS_SELL_MATRIX.ai_video;
  const planned: PlannedCrossSellRecommendation[] = [];

  for (const step of blueprint) {
    const candidates = gatherEligibleCandidates(
      step,
      excluded,
      input.liveOverlays,
      input.shavingBlockedDomains,
    );
    const picked = selectCandidateForStep(candidates, step, input, mode);
    if (!picked) continue;
    excluded.add(picked.program.slug.toLowerCase());
    planned.push({
      stage: step.stage,
      delayDays: step.delayDays,
      roleLabelVi: step.roleLabelVi,
      roleLabelEn: step.roleLabelEn,
      rationaleVi: step.rationaleVi,
      rationaleEn: step.rationaleEn,
      program: picked.program,
      selectionRegime: picked.selectionRegime,
      riskAdjustedYieldScore: picked.riskAdjustedYieldScore,
    });
  }

  return planned;
}
