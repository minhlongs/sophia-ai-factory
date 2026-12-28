/**
 * Deterministic Zero-LLM SaaS ROI & Break-Even Calculator + B2B Lead-Tier Scorer.
 *
 * Pure integer minor-unit arithmetic (`*_cents` and `*_bps`), zero I/O, <1ms runtime,
 * ZAI-POL-001 fail-closed direct-brand enforcement, and ad-parameter anti-cloaking invariance.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-roi-calculator
 */

import {
  getCuratedSaasProgramBySlug,
  isIntermediaryNetwork,
  type CuratedSaasNiche,
} from '../offers/curated-saas-directory';
import type { GeoComparisonPageModel, GeoLocale, GeoReviewPageModel } from './geo-affiliate-types';

export type RoiUsageMode = 'one_off' | 'scheduled_recurring' | 'ai_automation_continuous';
export type RoiLeadTier = 'tier_c_hobby' | 'tier_b_pro' | 'tier_a_whale';
export type SaasRoiPresetId =
  | 'ai_short_video_repurposing'
  | 'ad_attribution_roas_leak'
  | 'b2b_social_and_partner_funnel'
  | 'byok_vs_credit_video_stack'
  | 'workflow_automation_and_dev_ops';
export type RoiEvidenceState = 'ESTIMATED';

export interface RoiWorkloadInputs {
  readonly monthlyUnits: number; readonly teamSeats: number;
  readonly hourlyLaborRateCents: number; readonly usageMode: RoiUsageMode;
}

export interface SaasRoiPresetSpec {
  readonly id: SaasRoiPresetId;
  readonly labelVi: string; readonly labelEn: string;
  readonly unitLabelVi: string; readonly unitLabelEn: string;
  readonly minUnits: number; readonly maxUnits: number;
  readonly defaultUnits: number; readonly stepUnits: number;
  readonly quickUnitPresets: readonly number[];
  readonly minutesSavedPerUnit: number; readonly directRecoveryCentsPerUnit: number;
  readonly includedUnitsInBase: number; readonly volumeStepUnits: number;
  readonly volumeStepCents: number; readonly includedSeatsInBase: number;
  readonly extraSeatCents: number;
}

export interface ComputeSaasRoiInput {
  readonly slug: string; readonly brandName: string; readonly network: string;
  readonly startingPriceUsd: number; readonly recurringPct: number;
  readonly verifiedAtIso: string; readonly evidenceDigestSha256: string;
  readonly niche?: CuratedSaasNiche; readonly ctaHref?: string; readonly presetId?: SaasRoiPresetId;
  readonly monthlyUnits?: number; readonly teamSeats?: number;
  readonly hourlyLaborRateCents?: number; readonly usageMode?: RoiUsageMode;
}

export interface SaasRoiCalculationResult {
  readonly slug: string; readonly brandName: string; readonly presetId: SaasRoiPresetId;
  readonly isUnverified: boolean; readonly inputs: RoiWorkloadInputs;
  readonly startingPriceCents: number; readonly estimatedSaasSpendMonthlyCents: number;
  readonly manualBaselineMonthlyCents: number; readonly estimatedNetMonthlySavingsCents: number;
  readonly breakEvenDays: number | null; readonly recurringRateBps: number;
  readonly modeledPartnerCommissionMonthlyCents: number;
  readonly leadScore: number; readonly leadTier: RoiLeadTier;
  readonly evidenceState: RoiEvidenceState; readonly policyRuleId: 'ZAI-POL-001';
  readonly adParamInvariant: true; readonly calculationBasis: string;
  readonly verifiedAtIso: string; readonly evidenceDigestSha256: string;
}

export interface SaasComparisonRoiResult {
  readonly kind: 'comparison';
  readonly presetId: SaasRoiPresetId;
  readonly leftResult: SaasRoiCalculationResult;
  readonly rightResult: SaasRoiCalculationResult;
  readonly monthlySpendDeltaCents: number;
  readonly monthlySavingsDeltaCents: number;
}

export const SAAS_ROI_PRESETS: Readonly<Record<SaasRoiPresetId, SaasRoiPresetSpec>> = {
  ai_short_video_repurposing: {
    id: 'ai_short_video_repurposing',
    labelVi: 'Tái chế Video Ngắn & Phụ Đề AI',
    labelEn: 'AI Short-Form Video Repurposing & Captions',
    unitLabelVi: 'clip ngắn / tháng',
    unitLabelEn: 'short clips / mo',
    minUnits: 1, maxUnits: 2_000, defaultUnits: 40, stepUnits: 5,
    quickUnitPresets: [15, 40, 100, 250],
    minutesSavedPerUnit: 25, directRecoveryCentsPerUnit: 0,
    includedUnitsInBase: 30, volumeStepUnits: 30, volumeStepCents: 1_500,
    includedSeatsInBase: 1, extraSeatCents: 1_200,
  },
  ad_attribution_roas_leak: {
    id: 'ad_attribution_roas_leak',
    labelVi: 'Khôi Phục Thất Thoát ROAS & Attribution',
    labelEn: 'Ad Attribution & ROAS Leak Recovery',
    unitLabelVi: 'khối $1K ngân sách ads / tháng',
    unitLabelEn: '$1K tracked ad spend blocks / mo',
    minUnits: 1, maxUnits: 500, defaultUnits: 25, stepUnits: 5,
    quickUnitPresets: [10, 25, 75, 200],
    minutesSavedPerUnit: 12, directRecoveryCentsPerUnit: 3_500,
    includedUnitsInBase: 20, volumeStepUnits: 25, volumeStepCents: 5_000,
    includedSeatsInBase: 3, extraSeatCents: 2_500,
  },
  b2b_social_and_partner_funnel: {
    id: 'b2b_social_and_partner_funnel',
    labelVi: 'Phễu Outbound, Webinar & Đối Tác B2B',
    labelEn: 'B2B Social, Webinar & Partner Funnel',
    unitLabelVi: 'điểm chạm khách / đối tác / tháng',
    unitLabelEn: 'qualified outreach / partner touches / mo',
    minUnits: 1, maxUnits: 5_000, defaultUnits: 120, stepUnits: 10,
    quickUnitPresets: [40, 120, 400, 1_000],
    minutesSavedPerUnit: 8, directRecoveryCentsPerUnit: 0,
    includedUnitsInBase: 100, volumeStepUnits: 150, volumeStepCents: 2_000,
    includedSeatsInBase: 1, extraSeatCents: 1_900,
  },
  byok_vs_credit_video_stack: {
    id: 'byok_vs_credit_video_stack',
    labelVi: 'Sản Xuất Video AI: BYOK vs Gói Credit',
    labelEn: 'AI Video Production: BYOK vs Credit Stack',
    unitLabelVi: 'phút video xuất bản / tháng',
    unitLabelEn: 'rendered video mins / mo',
    minUnits: 1, maxUnits: 2_000, defaultUnits: 60, stepUnits: 5,
    quickUnitPresets: [20, 60, 150, 400],
    minutesSavedPerUnit: 18, directRecoveryCentsPerUnit: 0,
    includedUnitsInBase: 15, volumeStepUnits: 15, volumeStepCents: 2_900,
    includedSeatsInBase: 1, extraSeatCents: 2_000,
  },
  workflow_automation_and_dev_ops: {
    id: 'workflow_automation_and_dev_ops',
    labelVi: 'Tự Động Hóa Quy Trình & DevOps B2B',
    labelEn: 'Workflow Automation & B2B DevOps Ops',
    unitLabelVi: 'khối 1K tác vụ tự động / tháng',
    unitLabelEn: '1K automated workflow runs / mo',
    minUnits: 1, maxUnits: 2_000, defaultUnits: 50, stepUnits: 5,
    quickUnitPresets: [15, 50, 150, 500],
    minutesSavedPerUnit: 14, directRecoveryCentsPerUnit: 0,
    includedUnitsInBase: 25, volumeStepUnits: 25, volumeStepCents: 1_800,
    includedSeatsInBase: 2, extraSeatCents: 1_500,
  },
};

const SLUG_TO_PRESET: Readonly<Record<string, SaasRoiPresetId>> = {
  submagic: 'ai_short_video_repurposing', opusclip: 'ai_short_video_repurposing',
  descript: 'ai_short_video_repurposing', 'submagic-vs-opusclip': 'ai_short_video_repurposing',
  cometly: 'ad_attribution_roas_leak', dub: 'ad_attribution_roas_leak',
  tweethunter: 'b2b_social_and_partner_funnel', typefully: 'b2b_social_and_partner_funnel',
  demio: 'b2b_social_and_partner_funnel', refgrow: 'b2b_social_and_partner_funnel',
  rewardful: 'b2b_social_and_partner_funnel', apollo: 'b2b_social_and_partner_funnel',
  cal: 'b2b_social_and_partner_funnel', lemlist: 'b2b_social_and_partner_funnel',
  beehiiv: 'b2b_social_and_partner_funnel', 'tweethunter-vs-typefully': 'b2b_social_and_partner_funnel',
  'rewardful-vs-firstpromoter': 'b2b_social_and_partner_funnel',
  heygen: 'byok_vs_credit_video_stack', synthesia: 'byok_vs_credit_video_stack',
  elevenlabs: 'byok_vs_credit_video_stack', murf: 'byok_vs_credit_video_stack',
  'sophia-ai-factory': 'byok_vs_credit_video_stack',
  'sophia-vs-heygen-saas': 'byok_vs_credit_video_stack',
  'sophia-vs-invideo': 'byok_vs_credit_video_stack',
  'byok-vs-credit-subscriptions': 'byok_vs_credit_video_stack',
  make: 'workflow_automation_and_dev_ops',
  activepieces: 'workflow_automation_and_dev_ops',
  n8n: 'workflow_automation_and_dev_ops',
  pabbly: 'workflow_automation_and_dev_ops',
  zapier: 'workflow_automation_and_dev_ops',
};

const VALID_USAGE_MODES: ReadonlySet<RoiUsageMode> = new Set([
  'one_off', 'scheduled_recurring', 'ai_automation_continuous',
]);

export function formatUsdFromCents(cents: number): string {
  if (!Number.isFinite(cents)) return '—';
  const safe = Math.trunc(cents);
  const abs = Math.abs(safe);
  return `${safe < 0 ? '-' : ''}$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
}

export function resolveSaasRoiPreset(slug: string, niche?: CuratedSaasNiche): SaasRoiPresetSpec {
  const clean = slug.trim().toLowerCase();
  if (Object.hasOwn(SLUG_TO_PRESET, clean)) return SAAS_ROI_PRESETS[SLUG_TO_PRESET[clean]];
  const firstSegment = clean.split('-vs-')[0] ?? '';
  if (firstSegment && Object.hasOwn(SLUG_TO_PRESET, firstSegment)) {
    return SAAS_ROI_PRESETS[SLUG_TO_PRESET[firstSegment]];
  }
  const resolvedNiche = niche ?? getCuratedSaasProgramBySlug(clean)?.niche;
  if (resolvedNiche === 'analytics_data') return SAAS_ROI_PRESETS.ad_attribution_roas_leak;
  if (resolvedNiche === 'automation' || resolvedNiche === 'dev_tools') {
    return SAAS_ROI_PRESETS.workflow_automation_and_dev_ops;
  }
  if (resolvedNiche === 'ai_video') return SAAS_ROI_PRESETS.ai_short_video_repurposing;
  return SAAS_ROI_PRESETS.b2b_social_and_partner_funnel;
}

function clampInt(raw: number | undefined, fallback: number, min: number, max: number): number {
  const val = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : fallback;
  return Math.max(min, Math.min(max, val));
}

function scoreLeadTier(
  spendCents: number,
  baselineCents: number,
  usageMode: RoiUsageMode,
  teamSeats = 1,
): { readonly leadScore: number; readonly leadTier: RoiLeadTier } {
  const basis = Math.max(spendCents, Math.round(baselineCents * 0.25));
  const bracket = basis >= 50_000 ? 75 : basis >= 15_000 ? 55 : basis >= 3_000 ? 30 : 5;
  const mod = usageMode === 'one_off' ? -15 : usageMode === 'ai_automation_continuous' ? 25 : 20;
  const seatBonus = teamSeats >= 25 ? 25 : teamSeats >= 10 ? 15 : 0;
  const leadScore = Math.max(0, Math.min(100, bracket + mod + seatBonus));
  const leadTier: RoiLeadTier =
    leadScore >= 65 ? 'tier_a_whale' : leadScore >= 35 ? 'tier_b_pro' : 'tier_c_hobby';
  return { leadScore, leadTier };
}

function isSophiaFlatByokSlug(slug: string): boolean {
  const clean = slug.trim().toLowerCase();
  return clean === 'sophia-ai-factory' || clean === 'sophia' || clean === 'sophia-byok';
}

export function computeDeterministicSaasRoi(input: ComputeSaasRoiInput): SaasRoiCalculationResult {
  if (
    isIntermediaryNetwork(input.network.trim()) ||
    (input.ctaHref && /([?&])ref=sophia(?:[&#]|$)/i.test(input.ctaHref))
  ) {
    throw new Error('ZAI-POL-001: Custodial intermediary or platform ref injection rejected');
  }

  const preset = input.presetId
    ? SAAS_ROI_PRESETS[input.presetId]
    : resolveSaasRoiPreset(input.slug, input.niche);
  const monthlyUnits = clampInt(input.monthlyUnits, preset.defaultUnits, 1, 100_000);
  const teamSeats = clampInt(input.teamSeats, 1, 1, 500);
  const hourlyLaborRateCents = clampInt(input.hourlyLaborRateCents, 3_500, 500, 100_000);
  const usageMode: RoiUsageMode =
    input.usageMode && VALID_USAGE_MODES.has(input.usageMode)
      ? input.usageMode
      : 'scheduled_recurring';

  const isUnverified =
    input.startingPriceUsd <= 0 || input.evidenceDigestSha256 === 'unverified-pending-audit';
  const startingPriceCents = isUnverified ? 0 : Math.round(Math.max(0, input.startingPriceUsd) * 100);
  const extraVol =
    monthlyUnits > preset.includedUnitsInBase
      ? Math.ceil((monthlyUnits - preset.includedUnitsInBase) / preset.volumeStepUnits)
      : 0;
  const extraSeats = Math.max(0, teamSeats - preset.includedSeatsInBase);
  const flatByok = isSophiaFlatByokSlug(input.slug);
  const effectiveVolumeStepCents = flatByok ? 540 : preset.volumeStepCents;
  const effectiveExtraSeatCents = flatByok ? 0 : preset.extraSeatCents;
  const estimatedSaasSpendMonthlyCents = isUnverified
    ? 0
    : startingPriceCents + extraVol * effectiveVolumeStepCents + extraSeats * effectiveExtraSeatCents;

  const laborCents = Math.round((monthlyUnits * preset.minutesSavedPerUnit * hourlyLaborRateCents) / 60);
  const handoffCents = (teamSeats - 1) * Math.round((hourlyLaborRateCents * 120) / 60);
  const recoveryCents = monthlyUnits * preset.directRecoveryCentsPerUnit;
  const manualBaselineMonthlyCents = isUnverified ? 0 : laborCents + handoffCents + recoveryCents;
  const estimatedNetMonthlySavingsCents = manualBaselineMonthlyCents - estimatedSaasSpendMonthlyCents;
  const breakEvenDays =
    estimatedSaasSpendMonthlyCents === 0 || manualBaselineMonthlyCents <= 0
      ? null
      : Math.max(1, Math.min(365, Math.ceil((estimatedSaasSpendMonthlyCents * 30) / Math.max(1, manualBaselineMonthlyCents))));

  const recurringRateBps = Math.round(Math.max(0, input.recurringPct) * 100);
  const modeledPartnerCommissionMonthlyCents = Math.round(
    (estimatedSaasSpendMonthlyCents * recurringRateBps) / 10_000,
  );
  const { leadScore, leadTier } = scoreLeadTier(
    estimatedSaasSpendMonthlyCents,
    manualBaselineMonthlyCents,
    usageMode,
    teamSeats,
  );

  const calculationBasis = isUnverified
    ? 'UNAVAILABLE: verified starting price required before ROI modeling'
    : `spend=base(${startingPriceCents}c)+vol(${extraVol}*${effectiveVolumeStepCents}c)+seats(${extraSeats}*${effectiveExtraSeatCents}c); baseline=units(${monthlyUnits})*${preset.minutesSavedPerUnit}m*${hourlyLaborRateCents}c/60+handoff(${handoffCents}c)+recovery(${recoveryCents}c); partner=${recurringRateBps}bps`;

  return {
    slug: input.slug, brandName: input.brandName, presetId: preset.id, isUnverified,
    inputs: { monthlyUnits, teamSeats, hourlyLaborRateCents, usageMode },
    startingPriceCents, estimatedSaasSpendMonthlyCents, manualBaselineMonthlyCents,
    estimatedNetMonthlySavingsCents, breakEvenDays, recurringRateBps,
    modeledPartnerCommissionMonthlyCents, leadScore, leadTier,
    evidenceState: 'ESTIMATED', policyRuleId: 'ZAI-POL-001', adParamInvariant: true,
    calculationBasis, verifiedAtIso: input.verifiedAtIso, evidenceDigestSha256: input.evidenceDigestSha256,
  };
}

export function computeReviewPageRoi(
  model: GeoReviewPageModel,
  overrides?: Partial<RoiWorkloadInputs>,
): SaasRoiCalculationResult {
  const prog = getCuratedSaasProgramBySlug(model.slug);
  return computeDeterministicSaasRoi({
    slug: model.slug, brandName: model.brandName, network: prog?.network ?? model.directPlatform,
    startingPriceUsd: model.startingPriceUsd, recurringPct: model.recurringPct,
    verifiedAtIso: model.verifiedAtIso, evidenceDigestSha256: model.evidenceDigestSha256,
    niche: prog?.niche, ctaHref: model.cta.href, ...overrides,
  });
}

function resolveCuratedComparisonInputs(
  model: GeoComparisonPageModel,
  presetId: SaasRoiPresetId,
): readonly [ComputeSaasRoiInput, ComputeSaasRoiInput] {
  const fromCatalog = (slug: string, name: string, price: number, pct: number): ComputeSaasRoiInput => {
    const p = getCuratedSaasProgramBySlug(slug);
    return {
      slug: p?.slug ?? slug, brandName: p?.name ?? name, network: p?.network ?? 'direct',
      startingPriceUsd: p?.verifiedStartingPriceUsd ?? price, recurringPct: p?.recurringPct ?? pct,
      verifiedAtIso: p?.verifiedAtIso ?? model.verifiedAtIso,
      evidenceDigestSha256: p?.evidenceDigestSha256 ?? model.evidenceDigestSha256,
      niche: p?.niche, presetId,
    };
  };
  if (model.slug === 'submagic-vs-opusclip') return [fromCatalog('submagic', 'Submagic', 19, 30), fromCatalog('opusclip', 'OpusClip', 15, 25)];
  if (model.slug === 'tweethunter-vs-typefully') return [fromCatalog('tweethunter', 'TweetHunter', 49, 40), fromCatalog('typefully', 'Typefully', 12, 30)];
  if (model.slug === 'rewardful-vs-firstpromoter') {
    return [
      fromCatalog('rewardful', 'Rewardful', 49, 25),
      { slug: 'firstpromoter', brandName: 'FirstPromoter', network: 'firstpromoter', startingPriceUsd: 49, recurringPct: 30, verifiedAtIso: model.verifiedAtIso, evidenceDigestSha256: model.evidenceDigestSha256, presetId },
    ];
  }
  const byokBench: ComputeSaasRoiInput = {
    slug: 'sophia-byok', brandName: 'Sophia BYOK Stack', network: 'direct',
    startingPriceUsd: 12, recurringPct: 0, verifiedAtIso: model.verifiedAtIso,
    evidenceDigestSha256: model.evidenceDigestSha256, presetId,
  };
  const creditBench = model.slug === 'sophia-vs-invideo'
    ? { slug: 'invideo-credit-benchmark', brandName: 'InVideo Credit Tier', network: 'direct', startingPriceUsd: 28, recurringPct: 0, verifiedAtIso: model.verifiedAtIso, evidenceDigestSha256: model.evidenceDigestSha256, presetId }
    : fromCatalog('heygen', 'HeyGen SaaS', 29, 20);
  return [byokBench, creditBench];
}

export function computeDeterministicComparisonRoi(
  model: GeoComparisonPageModel,
  overrides?: Partial<RoiWorkloadInputs>,
): SaasComparisonRoiResult {
  const preset = resolveSaasRoiPreset(model.slug);
  const pair: readonly [ComputeSaasRoiInput, ComputeSaasRoiInput] =
    model.left && model.right
      ? [model.left, model.right].map((side): ComputeSaasRoiInput => {
          const p = getCuratedSaasProgramBySlug(side.slug);
          return {
            slug: side.slug, brandName: side.name, network: p?.network ?? side.directPlatform,
            startingPriceUsd: side.startingPriceUsd, recurringPct: side.recurringPct,
            verifiedAtIso: model.verifiedAtIso,
            evidenceDigestSha256: p?.evidenceDigestSha256 ?? model.evidenceDigestSha256,
            niche: p?.niche, ctaHref: side.cta.href, presetId: preset.id,
          };
        }) as [ComputeSaasRoiInput, ComputeSaasRoiInput]
      : resolveCuratedComparisonInputs(model, preset.id);

  const leftResult = computeDeterministicSaasRoi({ ...pair[0], ...overrides });
  const rightResult = computeDeterministicSaasRoi({ ...pair[1], ...overrides });
  return {
    kind: 'comparison', presetId: preset.id, leftResult, rightResult,
    monthlySpendDeltaCents: leftResult.estimatedSaasSpendMonthlyCents - rightResult.estimatedSaasSpendMonthlyCents,
    monthlySavingsDeltaCents: leftResult.estimatedNetMonthlySavingsCents - rightResult.estimatedNetMonthlySavingsCents,
  };
}

export function buildDeterministicRoiMarkdownBlock(
  locale: GeoLocale,
  resultOrPair: SaasRoiCalculationResult | SaasComparisonRoiResult,
): string {
  const isVi = locale === 'vi';
  const heading = isVi
    ? '## Bảng Ước Tính ROI & Hòa Vốn Tất Định (ESTIMATED)'
    : '## Deterministic ROI & Break-Even Benchmark (ESTIMATED)';
  const notice = isVi
    ? '> **ESTIMATED • Ước tính mô hình tất định (`ZAI-POL-001`, integer USD cents, <1ms, 0 LLM)** — Không phải cam kết doanh thu hoặc số tiền thực chi.'
    : '> **ESTIMATED • Deterministic Benchmark (`ZAI-POL-001`, integer USD cents, <1ms, 0 LLM)** — Modeled estimate only, never actual cash settled or guaranteed earnings.';

  if ('kind' in resultOrPair) {
    const { leftResult: l, rightResult: r } = resultOrPair;
    if (l.isUnverified && r.isUnverified) {
      return [heading, '', notice, '', isVi
        ? '- **Trạng thái dữ liệu:** `UNAVAILABLE` — Cả hai thương hiệu chưa có bảng giá xác minh độc lập (`—`).'
        : '- **Data Status:** `UNAVAILABLE` — Pending independent pricing verification for both tools (`—`).'].join('\n');
    }
    const fmt = (res: SaasRoiCalculationResult, val: number) => (res.isUnverified ? '— (UNAVAILABLE)' : formatUsdFromCents(val));
    const fmtD = (res: SaasRoiCalculationResult) => (res.isUnverified || res.breakEvenDays === null ? '—' : `${res.breakEvenDays}d`);
    const fmtTier = (res: SaasRoiCalculationResult) => (res.isUnverified ? '— (UNAVAILABLE)' : `\`${res.leadTier}\` (${res.leadScore}/100)`);
    return [
      heading, '', notice, '',
      `| Metric | ${l.brandName} | ${r.brandName} |`, '|---|---:|---:|',
      `| Estimated SaaS Spend / mo | ${fmt(l, l.estimatedSaasSpendMonthlyCents)} | ${fmt(r, r.estimatedSaasSpendMonthlyCents)} |`,
      `| Modeled Baseline Value / mo | ${fmt(l, l.manualBaselineMonthlyCents)} | ${fmt(r, r.manualBaselineMonthlyCents)} |`,
      `| Estimated Net Monthly Savings | ${fmt(l, l.estimatedNetMonthlySavingsCents)} | ${fmt(r, r.estimatedNetMonthlySavingsCents)} |`,
      `| Break-Even Days | ${fmtD(l)} | ${fmtD(r)} |`,
      `| Modeled Partner Commission / mo | ${fmt(l, l.modeledPartnerCommissionMonthlyCents)} | ${fmt(r, r.modeledPartnerCommissionMonthlyCents)} |`,
      `| B2B Lead-Fit Tier | ${fmtTier(l)} | ${fmtTier(r)} |`,
    ].join('\n');
  }

  const res = resultOrPair;
  if (res.isUnverified) {
    return [heading, '', notice, '', isVi
      ? '- **Trạng thái dữ liệu:** `UNAVAILABLE` — Thương hiệu chưa có bảng giá xác minh độc lập (`—`).'
      : '- **Data Status:** `UNAVAILABLE` — Pending independent pricing verification (`—`).'].join('\n');
  }

  return [
    heading, '', notice, '',
    '| Metric | Modeled Value (ESTIMATED) |', '|---|---:|',
    `| Preset | \`${res.presetId}\` |`,
    `| Estimated SaaS Spend / mo | ${formatUsdFromCents(res.estimatedSaasSpendMonthlyCents)} |`,
    `| Modeled Baseline Value / mo | ${formatUsdFromCents(res.manualBaselineMonthlyCents)} |`,
    `| Estimated Net Monthly Savings | ${formatUsdFromCents(res.estimatedNetMonthlySavingsCents)} |`,
    `| Break-Even Days | ${res.breakEvenDays !== null ? `${res.breakEvenDays}d` : '—'} |`,
    `| Modeled Partner Commission / mo | ${formatUsdFromCents(res.modeledPartnerCommissionMonthlyCents)} |`,
    `| B2B Lead-Fit Tier | \`${res.leadTier}\` (${res.leadScore}/100) |`,
  ].join('\n');
}
