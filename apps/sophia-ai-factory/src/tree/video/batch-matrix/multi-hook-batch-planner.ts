/**
 * Pure 3-in-1 Multi-Hook 9:16 Affiliate Batch Matrix Planner (`Xia-3`).
 * Renders 1 shared 16s Product Proof B-Roll body once and pairs it with
 * 3 distinct 2.8s Opening Hook angles for ~38%-55% BYOK FAL_KEY savings.
 *
 * Pure tree-layer domain engine: zero DB, DOM, forest, or land imports.
 * @module tree/video/batch-matrix/multi-hook-batch-planner
 */

export type MultiHookLayoutMode = 'split_bottom_40' | 'pip_bottom_right';

export type HookAngleId =
  | 'pain_loss_aversion'
  | 'versus_replacement'
  | 'hard_metric_proof';

export interface MultiHookBatchPlanInput {
  productName: string;
  painPoint: string;
  proofMetric: string;
  replacedTool?: string;
  vanityCoupon: string;
  baseSubId: string;
  locale: 'vi' | 'en';
  layoutMode?: MultiHookLayoutMode;
  /** Estimated BYOK cost (USD) for 1 shared 16s Product Proof B-Roll body. Default: $0.19 */
  singleVideoBrollCostUsd?: number;
  /** Estimated BYOK cost (USD) for 1 2.8s A-Roll Opening Hook render. Default: $0.11 */
  singleHookArollCostUsd?: number;
  /** Estimated BYOK cost (USD) for 1 final 9:16 FFmpeg/cloud compose pass. Default: $0.03 */
  singleComposeCostUsd?: number;
}

export interface MultiHookVariantPlan {
  variantIndex: 1 | 2 | 3;
  angleId: HookAngleId;
  shortTag: 'H1' | 'H2' | 'H3';
  label: string;
  subId: string;
  hookWindowSec: { start: number; end: number };
  openingScript: string;
  visualDirection: string;
  fullScriptWithBodyCue: string;
}

export interface SharedBodySegmentPlan {
  startSec: number;
  endSec: number;
  durationSec: number;
  layoutMode: MultiHookLayoutMode;
  vanityCoupon: string;
  bodyCue: string;
}

export interface MultiHookCostEconomics {
  currency: 'USD';
  costBasisLabel: string;
  hookArollCostUsd: number;
  sharedBrollCostUsd: number;
  composeCostUsd: number;
  naiveThreeFullRendersUsd: number;
  sharedBodyMatrixCostUsd: number;
  savedUsd: number;
  savedPercent: number;
  costMultiplierVsSingle: number;
  variantCount: 3;
}

export interface DeadHookDemotionRule {
  minClicks: number;
  maxConversions: number;
  action: 'auto_demote';
  description: string;
}

export interface MultiHookBatchPlan {
  locale: 'vi' | 'en';
  productName: string;
  vanityCoupon: string;
  baseSubId: string;
  layoutMode: MultiHookLayoutMode;
  sharedBody: SharedBodySegmentPlan;
  variants: readonly [MultiHookVariantPlan, MultiHookVariantPlan, MultiHookVariantPlan];
  economics: MultiHookCostEconomics;
  deadHookDemotionRule: DeadHookDemotionRule;
}

interface NormalizedPlanContext {
  locale: 'vi' | 'en';
  layoutMode: MultiHookLayoutMode;
  baseSubId: string;
  productName: string;
  painPoint: string;
  proofMetric: string;
  replacedTool: string;
  vanityCoupon: string;
}

const DEFAULT_BROLL_COST_USD = 0.19;
const DEFAULT_HOOK_AROLL_COST_USD = 0.11;
const DEFAULT_COMPOSE_COST_USD = 0.03;
const HOOK_END_SEC = 2.8;
const BODY_DURATION_SEC = 16;
const BODY_END_SEC = 18.8;

function toNonNegativeCents(usd: number | undefined, fallbackUsd: number): number {
  const raw = typeof usd === 'number' && Number.isFinite(usd) ? usd : fallbackUsd;
  return Math.max(0, Math.round(raw * 100));
}

function centsToUsd(cents: number): number {
  return cents / 100;
}

function sanitizeSubId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'matrix';
}

function normalizeText(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function normalizePlanContext(input: MultiHookBatchPlanInput): NormalizedPlanContext {
  const isVi = input.locale === 'vi';
  return {
    locale: input.locale,
    layoutMode: input.layoutMode ?? 'split_bottom_40',
    baseSubId: sanitizeSubId(input.baseSubId),
    productName: normalizeText(input.productName, isVi ? 'Sản phẩm' : 'Product'),
    painPoint: normalizeText(
      input.painPoint,
      isVi ? 'mất hàng giờ thao tác thủ công mỗi tuần' : 'wasting hours on manual workflows every week',
    ),
    proofMetric: normalizeText(
      input.proofMetric,
      isVi ? 'cắt 70% thời gian dựng clip demo' : 'cut demo turnaround time by 70%',
    ),
    replacedTool: normalizeText(
      input.replacedTool ?? '',
      isVi ? 'quy trình thủ công cũ' : 'your old manual stack',
    ),
    vanityCoupon: normalizeText(input.vanityCoupon, 'SAVE20').toUpperCase(),
  };
}

function buildEconomics(input: MultiHookBatchPlanInput): MultiHookCostEconomics {
  const brollCents = toNonNegativeCents(input.singleVideoBrollCostUsd, DEFAULT_BROLL_COST_USD);
  const hookCents = toNonNegativeCents(input.singleHookArollCostUsd, DEFAULT_HOOK_AROLL_COST_USD);
  const composeCents = toNonNegativeCents(input.singleComposeCostUsd, DEFAULT_COMPOSE_COST_USD);

  const singleFullCents = hookCents + brollCents + composeCents;
  const naiveThreeCents = 3 * singleFullCents;
  const sharedMatrixCents = brollCents + 3 * (hookCents + composeCents);
  const savedCents = Math.max(0, naiveThreeCents - sharedMatrixCents);
  const savedPercent =
    naiveThreeCents > 0 ? Math.round((savedCents / naiveThreeCents) * 100) : 0;
  const costMultiplierVsSingle =
    singleFullCents > 0
      ? Math.round((sharedMatrixCents / singleFullCents) * 100) / 100
      : 0;

  return {
    currency: 'USD',
    costBasisLabel:
      input.locale === 'vi'
        ? 'Chi phí render BYOK FAL_KEY ước tính (không phải doanh thu)'
        : 'Estimated BYOK FAL_KEY render cost (not revenue)',
    hookArollCostUsd: centsToUsd(hookCents),
    sharedBrollCostUsd: centsToUsd(brollCents),
    composeCostUsd: centsToUsd(composeCents),
    naiveThreeFullRendersUsd: centsToUsd(naiveThreeCents),
    sharedBodyMatrixCostUsd: centsToUsd(sharedMatrixCents),
    savedUsd: centsToUsd(savedCents),
    savedPercent,
    costMultiplierVsSingle,
    variantCount: 3,
  };
}

function getLayoutLabel(layoutMode: MultiHookLayoutMode, locale: 'vi' | 'en'): string {
  const labels: Record<MultiHookLayoutMode, Record<'vi' | 'en', string>> = {
    split_bottom_40: {
      vi: 'Chia màn hình 60/40 (demo màn hình trên, speaker 40% dưới)',
      en: '60/40 Split-Screen (product demo top 60%, speaker bottom 40%)',
    },
    pip_bottom_right: {
      vi: 'PiP góc dưới phải (demo toàn màn hình + khung speaker)',
      en: 'PiP Bottom-Right (full-frame demo + speaker inset)',
    },
  };
  return labels[layoutMode][locale];
}

function buildHookVariants(
  ctx: NormalizedPlanContext,
  bodyCue: string,
): readonly [MultiHookVariantPlan, MultiHookVariantPlan, MultiHookVariantPlan] {
  const isVi = ctx.locale === 'vi';
  const h1Script = isVi
    ? `Mỗi tuần bạn vẫn đang ${ctx.painPoint}? Nhìn màn hình này 16 giây để thấy cách ${ctx.productName} khóa luôn khâu đó.`
    : `Still ${ctx.painPoint} every week? Watch this 16-second screen walkthrough to see how ${ctx.productName} removes that bottleneck.`;
  const h2Script = isVi
    ? `Dừng trả phí và tốn sức cho ${ctx.replacedTool}. Đây là workflow mới trên ${ctx.productName} mà team chạy thực tế đang chuyển sang.`
    : `Stop burning time and budget on ${ctx.replacedTool}. Here is the ${ctx.productName} workflow performance teams are switching to.`;
  const h3Script = isVi
    ? `Con số thật trên màn hình: ${ctx.proofMetric} với ${ctx.productName}. Xem đúng 3 bước chạy trực tiếp ngay bên trên.`
    : `Measured directly on screen: ${ctx.proofMetric} with ${ctx.productName}. Watch the exact 3-step live run right above.`;

  return [
    {
      variantIndex: 1,
      angleId: 'pain_loss_aversion',
      shortTag: 'H1',
      label: isVi ? 'Hook 1 · Nỗi đau đốt thời gian/chi phí' : 'Hook 1 · Pain & Loss Aversion',
      subId: `${ctx.baseSubId}_h1_pain`,
      hookWindowSec: { start: 0, end: HOOK_END_SEC },
      openingScript: h1Script,
      visualDirection: isVi
        ? 'Cận mặt speaker tự nhiên 0.0s–2.8s, phụ đề nổi từ khóa nỗi đau, chuyển thẳng sang thân B-Roll 60/40.'
        : 'Tight natural speaker frame 0.0s–2.8s with pain-point keyword highlight, hard-cut into shared proof body.',
      fullScriptWithBodyCue: `${h1Script}\n${bodyCue}`,
    },
    {
      variantIndex: 2,
      angleId: 'versus_replacement',
      shortTag: 'H2',
      label: isVi ? 'Hook 2 · Ngừng dùng cách/công cụ cũ' : 'Hook 2 · "Stop Using X" Replacement',
      subId: `${ctx.baseSubId}_h2_vs`,
      hookWindowSec: { start: 0, end: HOOK_END_SEC },
      openingScript: h2Script,
      visualDirection: isVi
        ? `So sánh nhanh ${ctx.replacedTool} vs ${ctx.productName} trong 2.8s đầu, giữ bố cục ${ctx.layoutMode} đồng nhất.`
        : `Fast contrast card (${ctx.replacedTool} vs ${ctx.productName}) in first 2.8s before locking into ${ctx.layoutMode}.`,
      fullScriptWithBodyCue: `${h2Script}\n${bodyCue}`,
    },
    {
      variantIndex: 3,
      angleId: 'hard_metric_proof',
      shortTag: 'H3',
      label: isVi ? 'Hook 3 · Mở thẳng bằng số đo + demo 60/40' : 'Hook 3 · Hard Metric & Live Proof',
      subId: `${ctx.baseSubId}_h3_proof`,
      hookWindowSec: { start: 0, end: HOOK_END_SEC },
      openingScript: h3Script,
      visualDirection: isVi
        ? 'Đưa số đo thực tế lên khung demo 60% ngay giây 0.0, không mở bài rườm rà.'
        : 'Lead with verified screen metric in top 60% frame at 0.0s — zero warm-up fluff.',
      fullScriptWithBodyCue: `${h3Script}\n${bodyCue}`,
    },
  ];
}

export function buildMultiHookBatchPlan(
  input: MultiHookBatchPlanInput,
): MultiHookBatchPlan {
  const ctx = normalizePlanContext(input);
  const layoutLabel = getLayoutLabel(ctx.layoutMode, ctx.locale);
  const bodyCue =
    ctx.locale === 'vi'
      ? `[2.8s–18.8s · Thân B-Roll dùng chung · ${layoutLabel}] Quay thẳng màn hình thao tác thật trên ${ctx.productName}, chứng minh "${ctx.proofMetric}", kết bằng mã ${ctx.vanityCoupon} ở link mô tả.`
      : `[2.8s–18.8s · Shared Proof B-Roll · ${layoutLabel}] Walk through the live ${ctx.productName} screen proving "${ctx.proofMetric}", then close with coupon ${ctx.vanityCoupon} via the tracked bio link.`;

  const sharedBody: SharedBodySegmentPlan = {
    startSec: HOOK_END_SEC,
    endSec: BODY_END_SEC,
    durationSec: BODY_DURATION_SEC,
    layoutMode: ctx.layoutMode,
    vanityCoupon: ctx.vanityCoupon,
    bodyCue,
  };

  const deadHookDemotionRule: DeadHookDemotionRule = {
    minClicks: 30,
    maxConversions: 0,
    action: 'auto_demote',
    description:
      ctx.locale === 'vi'
        ? 'Tự động hạ ưu tiên hook chết khi đạt >= 30 click nhưng 0 chuyển đổi; dồn phân phối cho hook thắng.'
        : 'Auto-demote dead hooks at >= 30 clicks with 0 conversions and shift distribution to the winning hook.',
  };

  return {
    locale: ctx.locale,
    productName: ctx.productName,
    vanityCoupon: ctx.vanityCoupon,
    baseSubId: ctx.baseSubId,
    layoutMode: ctx.layoutMode,
    sharedBody,
    variants: buildHookVariants(ctx, bodyCue),
    economics: buildEconomics(input),
    deadHookDemotionRule,
  };
}

export const OPUS_SEVEN_HOOK_ARCHETYPES = [
  'product_outcome_showcase',
  'expert_explainer_setup',
  'contrarian_open',
  'pov_relatable_pain',
  'proof_first_metric',
  'open_loop_curiosity',
  'speed_run_tutorial',
] as const;

export type OpusHookArchetypeId = (typeof OPUS_SEVEN_HOOK_ARCHETYPES)[number];

export interface ThreeSecondHookStackTiming {
  readonly visualTrigger_0_0_to_0_5s: string;
  readonly spokenSeoCuriosity_0_5_to_1_5s: string;
  readonly beneficiaryContextLock_1_5_to_3_0s: string;
}

export interface HookPromiseAlignmentResult {
  readonly aligned: boolean;
  readonly score: number;
  readonly mismatchReasons: readonly string[];
}

export interface SevenArchetypeHookVariantPlan {
  readonly variantIndex: number;
  readonly archetypeId: OpusHookArchetypeId;
  readonly shortTag: `H${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
  readonly label: string;
  readonly subId: string;
  readonly hookWindowSec: { readonly start: 0; readonly end: 3 };
  readonly threeSecondStack: ThreeSecondHookStackTiming;
  readonly openingScript: string;
  readonly promiseAlignment: HookPromiseAlignmentResult;
  readonly fullScriptWithBodyCue: string;
}

export interface SharedBodyCtaVariant {
  readonly ctaIndex: 1 | 2;
  readonly ctaKey: 'cta_direct_coupon_bridge' | 'cta_comment_keyword_dm';
  readonly script: string;
}

export interface SevenArchetypeMatrixEconomics {
  readonly currency: 'USD';
  readonly costBasisLabel: string;
  readonly hookCount: 3 | 4 | 5 | 6 | 7;
  readonly ctaCount: 1 | 2;
  readonly hookArollCostUsd: number;
  readonly sharedBrollCostUsd: number;
  readonly composeCostUsd: number;
  readonly naiveFullRendersUsd: number;
  readonly sharedBodyMatrixCostUsd: number;
  readonly savedUsd: number;
  readonly savedPercent: number;
}

export interface SevenArchetypeSharedBodyMatrixInput extends MultiHookBatchPlanInput {
  readonly hookCount?: 3 | 4 | 5 | 6 | 7;
  readonly vocPainQuote?: string;
  readonly ctaCount?: 1 | 2;
  readonly sharedBodyDurationSec?: number;
}

export interface SevenArchetypeSharedBodyMatrixPlan {
  readonly locale: 'vi' | 'en';
  readonly productName: string;
  readonly vanityCoupon: string;
  readonly baseSubId: string;
  readonly layoutMode: MultiHookLayoutMode;
  readonly hookCount: 3 | 4 | 5 | 6 | 7;
  readonly vocPainQuote: string | null;
  readonly sharedBody: SharedBodySegmentPlan;
  readonly variants: readonly SevenArchetypeHookVariantPlan[];
  readonly ctaVariants: readonly SharedBodyCtaVariant[];
  readonly economics: SevenArchetypeMatrixEconomics;
  readonly allHooksAlignedWithBody: boolean;
}

const CLICKBAIT_HYPERBOLE_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(1000x|100x guaranteed|instant millions|overnight rich|guaranteed viral)\b/i,
    reason: 'Unverified hyperbolic multiplier/viral guarantee triggers early-exit and unfollow penalties.',
  },
  {
    pattern: /\b(free forever|100% free forever|zero effort forever)\b/i,
    reason: 'Unverified "free forever" promise mismatches paid SaaS proof body.',
  },
  {
    pattern: /\b(wait for it|hey guys|don'?t scroll)\b/i,
    reason: 'Stale dead-on-arrival 2024 cliché opening degrades 0-3s hook retention.',
  },
];

export function verifyHookPromiseMatchesSharedBody(
  hookScript: string,
  sharedBodyContext: {
    readonly productName: string;
    readonly proofMetric: string;
    readonly painPoint: string;
  },
): HookPromiseAlignmentResult {
  const trimmedHook = hookScript.trim();
  const mismatchReasons: string[] = [];

  if (trimmedHook.length === 0) {
    return {
      aligned: false,
      score: 0,
      mismatchReasons: ['Opening hook script is empty.'],
    };
  }

  for (const rule of CLICKBAIT_HYPERBOLE_PATTERNS) {
    if (rule.pattern.test(trimmedHook)) {
      mismatchReasons.push(rule.reason);
    }
  }

  const loweredHook = trimmedHook.toLowerCase();
  const anchors = [
    sharedBodyContext.productName.trim().toLowerCase(),
    ...sharedBodyContext.proofMetric
      .toLowerCase()
      .split(/[^a-z0-9À-ɏḀ-ỿ]+/i)
      .filter((tok) => tok.length >= 4),
    ...sharedBodyContext.painPoint
      .toLowerCase()
      .split(/[^a-z0-9À-ɏḀ-ỿ]+/i)
      .filter((tok) => tok.length >= 4),
  ].filter((tok) => tok.length >= 2);

  const uniqueAnchors = Array.from(new Set(anchors));
  const matchedAnchors = uniqueAnchors.filter((tok) => loweredHook.includes(tok));

  if (uniqueAnchors.length > 0 && matchedAnchors.length === 0) {
    mismatchReasons.push(
      'Hook script shares zero product, pain, or proof-metric terms with the shared body.',
    );
  }

  const baseScore = mismatchReasons.length === 0 ? 100 : Math.max(0, 100 - mismatchReasons.length * 40);
  return {
    aligned: mismatchReasons.length === 0,
    score: baseScore,
    mismatchReasons,
  };
}

interface ArchetypeCopyOutput {
  label: string;
  shortSlug: string;
  threeSecondStack: ThreeSecondHookStackTiming;
  openingScript: string;
}

type ArchetypeCopyBuilder = (
  ctx: NormalizedPlanContext,
  activePain: string,
  isVi: boolean,
) => ArchetypeCopyOutput;

const ARCHETYPE_COPY_BUILDERS: Readonly<Record<OpusHookArchetypeId, ArchetypeCopyBuilder>> = {
  product_outcome_showcase: (ctx, _activePain, isVi) => ({
    label: isVi ? 'Thành quả sản phẩm trước (2x lượt xem)' : 'Product Outcome Showcase (2x Views)',
    shortSlug: 'outcome',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Flash finished ${ctx.productName} live UI output (${ctx.proofMetric}) in top 60% frame.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Name ${ctx.productName} + "${ctx.proofMetric}" as the curiosity hook.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Lock viewer payoff—rewind to step 1 inside the shared proof body.`,
    },
    openingScript: isVi
      ? `Đây là kết quả thật (${ctx.proofMetric}) vừa chạy xong trên ${ctx.productName} — tua ngược lại 3 bước để xem cách làm.`
      : `Here is the finished result (${ctx.proofMetric}) straight out of ${ctx.productName} — let's rewind to step 1.`,
  }),

  expert_explainer_setup: (ctx, activePain, isVi) => ({
    label: isVi ? 'Chuyên gia phân tích lỗi quy trình' : 'Expert Explainer Setup',
    shortSlug: 'expert',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Direct eye-line handheld frame + on-screen callout of ${ctx.productName}.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: State the hidden workflow bottleneck ("${activePain}") with exact category SEO keyword.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Promise the exact single-bottleneck ${ctx.productName} screen walkthrough.`,
    },
    openingScript: isVi
      ? `Lý do hầu hết team vẫn ${activePain}: họ bỏ qua đúng 1 thiết lập trong ${ctx.productName}.`
      : `The real reason teams stay stuck ${activePain}: they miss one workflow switch inside ${ctx.productName}.`,
  }),

  contrarian_open: (ctx, _activePain, isVi) => ({
    label: isVi ? 'Mở đầu ngược dòng (Contrarian)' : 'Contrarian Open',
    shortSlug: 'contrarian',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Red-X cut over ${ctx.replacedTool} transitioning immediately to ${ctx.productName} UI.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Challenge conventional reliance on ${ctx.replacedTool}.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Contrast directly with ${ctx.proofMetric} on ${ctx.productName}.`,
    },
    openingScript: isVi
      ? `Ngược với số đông: càng dùng ${ctx.replacedTool} càng chậm. Xem ${ctx.productName} đạt ${ctx.proofMetric} chỉ trên 1 màn hình.`
      : `Unpopular take: sticking with ${ctx.replacedTool} is slowing your team down. Watch ${ctx.productName} hit ${ctx.proofMetric} live.`,
  }),

  pov_relatable_pain: (ctx, activePain, isVi) => ({
    label: isVi ? 'POV nỗi đau thực tế từ VoC' : 'POV Relatable VoC Pain',
    shortSlug: 'pov',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Over-the-shoulder desk shot matching verbatim customer pain.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Quote verbatim VoC friction ("${activePain}").`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Pivot cleanly to ${ctx.productName} eliminating that exact step.`,
    },
    openingScript: isVi
      ? `POV: bạn lại phải ${activePain} lúc 10 giờ tối — đây là cách ${ctx.productName} cắt đứt khâu đó.`
      : `POV: you are stuck ${activePain} again tonight — here is how ${ctx.productName} removes that step.`,
  }),

  proof_first_metric: (ctx, _activePain, isVi) => ({
    label: isVi ? 'Số liệu đo thật ngay giây 0' : 'Proof-First Metric',
    shortSlug: 'metric',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Zoom-in telemetry overlay displaying "${ctx.proofMetric}" inside ${ctx.productName}.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Speak the measured number "${ctx.proofMetric}" clearly.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Invite viewer to verify the live recording in the next 18 seconds.`,
    },
    openingScript: isVi
      ? `Số đo thật: ${ctx.proofMetric} nhờ ${ctx.productName} — xem bản quay màn hình trực tiếp không cắt ghép.`
      : `Measured live: ${ctx.proofMetric} using ${ctx.productName} — watch the unedited screen capture right now.`,
  }),

  open_loop_curiosity: (ctx, _activePain, isVi) => ({
    label: isVi ? 'Vòng mở tò mò (Open Loop)' : 'Open-Loop Curiosity',
    shortSlug: 'openloop',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Split stopwatch comparing ${ctx.replacedTool} vs ${ctx.productName}.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Open a concrete timing loop without clickbait hype.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Promise the exact checkpoint inside ${ctx.productName} that delivers ${ctx.proofMetric}.`,
    },
    openingScript: isVi
      ? `Chúng tôi bấm giờ chạy cùng 1 task giữa ${ctx.replacedTool} và ${ctx.productName} — chênh lệch ở giây thứ 12 rất đáng xem.`
      : `We timed the exact same task on ${ctx.replacedTool} vs ${ctx.productName} — watch what happens at second 12.`,
  }),

  speed_run_tutorial: (ctx, activePain, isVi) => ({
    label: isVi ? 'Hướng dẫn Speed-Run 3 bước' : 'Speed-Run Tutorial',
    shortSlug: 'speedrun',
    threeSecondStack: {
      visualTrigger_0_0_to_0_5s: `0.0–0.5s: Cursor already hovering over the first real button in ${ctx.productName}.`,
      spokenSeoCuriosity_0_5_to_1_5s: `0.5–1.5s: Declare a 3-click live walkthrough for ${ctx.productName}.`,
      beneficiaryContextLock_1_5_to_3_0s: `1.5–3.0s: Lock outcome ("${ctx.proofMetric}") and start click 1 immediately.`,
    },
    openingScript: isVi
      ? `Hướng dẫn nhanh 3 click trên ${ctx.productName} để đạt ${ctx.proofMetric} mà không phải ${activePain}.`
      : `3-click speed-run inside ${ctx.productName} to hit ${ctx.proofMetric} without ${activePain}.`,
  }),
};

function buildArchetypeCopy(
  archetypeId: OpusHookArchetypeId,
  ctx: NormalizedPlanContext,
  vocPainQuote: string | null,
): ArchetypeCopyOutput {
  return ARCHETYPE_COPY_BUILDERS[archetypeId](ctx, vocPainQuote || ctx.painPoint, ctx.locale === 'vi');
}

/**
 * 7-Archetype Shared-Body Hook Matrix Planner (OpusClip 34,635-clip benchmark).
 * Pairs 3..7 distinct 0.0–3.0s 3-layer hooks + 1..2 CTAs onto 1 shared 15–22s
 * single-bottleneck SaaS UI proof body with anti-clickbait promise verification.
 */
export function buildSevenArchetypeSharedBodyMatrix(
  input: SevenArchetypeSharedBodyMatrixInput,
): SevenArchetypeSharedBodyMatrixPlan {
  const ctx = normalizePlanContext(input);
  const rawHookCount =
    typeof input.hookCount === 'number' && Number.isFinite(input.hookCount)
      ? Math.floor(input.hookCount)
      : 7;
  const hookCount = Math.min(7, Math.max(3, rawHookCount)) as 3 | 4 | 5 | 6 | 7;
  const rawCtaCount =
    typeof input.ctaCount === 'number' && Number.isFinite(input.ctaCount)
      ? Math.floor(input.ctaCount)
      : 2;
  const ctaCount = Math.min(2, Math.max(1, rawCtaCount)) as 1 | 2;
  const rawBodySec =
    typeof input.sharedBodyDurationSec === 'number' && Number.isFinite(input.sharedBodyDurationSec)
      ? input.sharedBodyDurationSec
      : 18;
  const sharedBodyDurationSec = Math.min(22, Math.max(15, Math.round(rawBodySec)));
  const vocPainQuote = input.vocPainQuote?.trim() ? input.vocPainQuote.trim() : null;
  const layoutLabel = getLayoutLabel(ctx.layoutMode, ctx.locale);

  const bodyStartSec = 3;
  const bodyEndSec = bodyStartSec + sharedBodyDurationSec;
  const bodyCue =
    ctx.locale === 'vi'
      ? `[${bodyStartSec}s–${bodyEndSec}s · Thân Proof UI dùng chung 1 điểm nghẽn · ${layoutLabel}] Quay trực tiếp 1 luồng xử lý thật trên ${ctx.productName}, chứng minh "${ctx.proofMetric}", kết thúc bằng mã ${ctx.vanityCoupon}.`
      : `[${bodyStartSec}s–${bodyEndSec}s · Shared Single-Bottleneck SaaS UI Proof · ${layoutLabel}] Walk through 1 real workflow on ${ctx.productName} proving "${ctx.proofMetric}", then close with coupon ${ctx.vanityCoupon}.`;

  const sharedBody: SharedBodySegmentPlan = {
    startSec: bodyStartSec,
    endSec: bodyEndSec,
    durationSec: sharedBodyDurationSec,
    layoutMode: ctx.layoutMode,
    vanityCoupon: ctx.vanityCoupon,
    bodyCue,
  };

  const selectedArchetypes = OPUS_SEVEN_HOOK_ARCHETYPES.slice(0, hookCount);
  const variants: SevenArchetypeHookVariantPlan[] = selectedArchetypes.map((archetypeId, idx) => {
    const copy = buildArchetypeCopy(archetypeId, ctx, vocPainQuote);
    const variantIndex = (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    const promiseAlignment = verifyHookPromiseMatchesSharedBody(copy.openingScript, {
      productName: ctx.productName,
      proofMetric: ctx.proofMetric,
      painPoint: vocPainQuote || ctx.painPoint,
    });

    return {
      variantIndex,
      archetypeId,
      shortTag: `H${variantIndex}` as `H${1 | 2 | 3 | 4 | 5 | 6 | 7}`,
      label: copy.label,
      subId: `${ctx.baseSubId}_h${variantIndex}_${copy.shortSlug}`,
      hookWindowSec: { start: 0, end: 3 },
      threeSecondStack: copy.threeSecondStack,
      openingScript: copy.openingScript,
      promiseAlignment,
      fullScriptWithBodyCue: `${copy.openingScript}\n${bodyCue}`,
    };
  });

  const allCtas: readonly SharedBodyCtaVariant[] = [
    {
      ctaIndex: 1,
      ctaKey: 'cta_direct_coupon_bridge',
      script:
        ctx.locale === 'vi'
          ? `Mở link mô tả và dùng mã ${ctx.vanityCoupon} để mở gói dùng thử ${ctx.productName}.`
          : `Tap the tracked bio link and lock code ${ctx.vanityCoupon} to test ${ctx.productName} live.`,
    },
    {
      ctaIndex: 2,
      ctaKey: 'cta_comment_keyword_dm',
      script:
        ctx.locale === 'vi'
          ? `Bình luận "${ctx.vanityCoupon}" để nhận link kiểm chứng + checklist workflow ${ctx.productName}.`
          : `Comment "${ctx.vanityCoupon}" and we will reply with the verified ${ctx.productName} link & workflow checklist.`,
    },
  ];
  const ctaVariants = allCtas.slice(0, ctaCount);

  const brollCents = toNonNegativeCents(input.singleVideoBrollCostUsd, DEFAULT_BROLL_COST_USD);
  const hookCents = toNonNegativeCents(input.singleHookArollCostUsd, DEFAULT_HOOK_AROLL_COST_USD);
  const composeCents = toNonNegativeCents(input.singleComposeCostUsd, DEFAULT_COMPOSE_COST_USD);
  const totalCombos = hookCount * ctaCount;
  const singleFullCents = hookCents + brollCents + composeCents;
  const naiveFullCents = totalCombos * singleFullCents;
  // 1 shared body + N hooks + (N * C) lightweight compose passes
  const sharedMatrixCents = brollCents + hookCount * hookCents + totalCombos * composeCents;
  const savedCents = Math.max(0, naiveFullCents - sharedMatrixCents);
  const savedPercent =
    naiveFullCents > 0 ? Math.round((savedCents / naiveFullCents) * 100) : 0;

  return {
    locale: ctx.locale,
    productName: ctx.productName,
    vanityCoupon: ctx.vanityCoupon,
    baseSubId: ctx.baseSubId,
    layoutMode: ctx.layoutMode,
    hookCount,
    vocPainQuote,
    sharedBody,
    variants,
    ctaVariants,
    economics: {
      currency: 'USD',
      costBasisLabel:
        ctx.locale === 'vi'
          ? `Chi phí render BYOK ước tính cho 1 thân chung × ${hookCount} hook × ${ctaCount} CTA (không phải doanh thu)`
          : `Estimated BYOK render cost for 1 shared body × ${hookCount} hooks × ${ctaCount} CTAs (not revenue)`,
      hookCount,
      ctaCount,
      hookArollCostUsd: centsToUsd(hookCents),
      sharedBrollCostUsd: centsToUsd(brollCents),
      composeCostUsd: centsToUsd(composeCents),
      naiveFullRendersUsd: centsToUsd(naiveFullCents),
      sharedBodyMatrixCostUsd: centsToUsd(sharedMatrixCents),
      savedUsd: centsToUsd(savedCents),
      savedPercent,
    },
    allHooksAlignedWithBody: variants.every((v) => v.promiseAlignment.aligned),
  };
}
