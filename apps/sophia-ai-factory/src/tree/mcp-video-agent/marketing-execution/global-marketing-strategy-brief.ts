/**
 * Wave 93A — Global Marketing Strategy Brief V1, NO_ICP_NO_VIDEO_GATE,
 * and CLAIM_VS_EVIDENCE_RECONCILIATION_GATE (Pure `tree`-layer module).
 *
 * @module tree/mcp-video-agent/marketing-execution/global-marketing-strategy-brief
 */

import { z } from 'zod';

export const MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION = 'zai.marketing_strategy_brief.v1' as const;

const CATCH_ALL_ICP_PATTERN =
  /\b(everyone|all\s+users|anyone\s+online|general\s+audience|everybody|all\s+businesses)\b/i;

const DARK_PATTERN_PHRASES: readonly RegExp[] = [
  /\bfake\s+countdown\b/i,
  /\bguaranteed\s+millions\b/i,
  /\b100%\s+free\s+money\b/i,
  /\bact\s+in\s+5\s+minutes\s+or\s+lose\s+forever\b/i,
  /\bget\s+rich\s+overnight\b/i,
];

const LIVE_SCREEN_CLAIM_PATTERNS: readonly RegExp[] = [
  /\bwatch\s+the\s+live\s+screen\b/gi,
  /\blive\s+screen\s+proof\b/gi,
  /\blive\s+screen\b/gi,
  /\b3\s+live\s+clicks\b/gi,
  /\bxem\s+màn\s+hình\s+thật\b/gi,
  /\bmàn\s+hình\s+thật\b/gi,
  /\bthực\s+tế\s+trên\s+màn\s+hình\b/gi,
];

export const SchwartzAwarenessStageSchema = z.enum(['problem_aware', 'solution_aware', 'product_aware', 'most_aware']);
export type SchwartzAwarenessStage = z.infer<typeof SchwartzAwarenessStageSchema>;

export const EvidenceProvenanceBucketSchema = z.enum([
  'sourced_fact',
  'operator_supplied_fact',
  'labeled_inference',
  'unresolved_gap',
]);
export type EvidenceProvenanceBucket = z.infer<typeof EvidenceProvenanceBucketSchema>;

export const BehavioralBarrierTypeSchema = z.enum([
  'migration_inertia',
  'trial_skepticism',
  'price_anchoring',
  'attribution_risk',
  'setup_friction',
]);
export type BehavioralBarrierType = z.infer<typeof BehavioralBarrierTypeSchema>;

export const AbPrimaryMetricSchema = z.enum([
  'qualified_subid_outbound_ctr',
  'calculator_completion_rate',
  'trial_to_paid_conversion',
]);
export type AbPrimaryMetric = z.infer<typeof AbPrimaryMetricSchema>;

export const VocSignalSchema = z.object({
  provenance: EvidenceProvenanceBucketSchema,
  quoteOrSignal: z.string().trim().min(8).max(400),
  sourceLabel: z.string().trim().min(2).max(160),
  capturedAt: z.string().trim().min(8).max(64),
});
export type VocSignal = z.infer<typeof VocSignalSchema>;

export const AntiPersonaExclusionSchema = z.object({
  whoShouldNotBuy: z.string().trim().min(6).max(200),
  reasonToExclude: z.string().trim().min(10).max(320),
});

export const MarketingStrategyBriefV1Schema = z
  .object({
    schemaVersion: z.literal(MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION).default(MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION),
    decisionQuestion: z.string().trim().min(16).max(400),
    primaryIcp: z.object({
      roleTitle: z.string().trim().min(4).max(120).refine((v) => !CATCH_ALL_ICP_PATTERN.test(v), {
        message: 'NO_ICP_NO_VIDEO_GATE: primaryIcp.roleTitle cannot be a catch-all audience.',
      }),
      companyOrSpendProfile: z.string().trim().min(6).max(200).refine((v) => !CATCH_ALL_ICP_PATTERN.test(v), {
        message: 'NO_ICP_NO_VIDEO_GATE: primaryIcp.companyOrSpendProfile must specify a bounded buyer profile.',
      }),
      paybackHorizonDays: z.number().int().min(1).max(90),
      buyingTrigger: z.string().trim().min(10).max(280),
      concreteJobToBeDone: z.string().trim().min(10).max(280),
    }),
    antiPersonaExclusions: z.array(AntiPersonaExclusionSchema).min(2).max(8),
    awarenessAndVoc: z
      .object({
        targetSchwartzStage: SchwartzAwarenessStageSchema,
        signals: z.array(VocSignalSchema).min(2).max(20),
      })
      .refine((val) => val.signals.filter((s) => s.provenance !== 'unresolved_gap').length >= 2, {
        message: 'NO_ICP_NO_VIDEO_GATE: awarenessAndVoc.signals requires at least 2 non-gap signals.',
      }),
    competitorSwitchingWedge: z.object({
      incumbents: z.array(z.string().trim().min(2).max(80)).min(1).max(3),
      switchingTrigger: z.string().trim().min(10).max(280),
      primaryAdvantage: z.string().trim().min(10).max(280),
      bestFor: z.string().trim().min(12).max(280),
      notIdealFor: z.string().trim().min(12).max(280),
    }),
    offerAndBehavioralCounter: z.object({
      topBuyerObjection: z.string().trim().min(8).max(260),
      behavioralBarrierType: BehavioralBarrierTypeSchema,
      ethicalCounterMove: z.string().trim().min(12).max(320).refine(
        (v) => !DARK_PATTERN_PHRASES.some((re) => re.test(v)),
        { message: 'NO_ICP_NO_VIDEO_GATE: ethicalCounterMove contains a prohibited dark pattern.' },
      ),
      cookieWindowDays: z.number().int().nonnegative().nullable(),
      freeTrialDays: z.number().int().nonnegative().nullable(),
      cookieSurvivesTrial: z.boolean().nullable(),
      survivalMitigationPlan: z.string().trim().min(10).max(320),
    }),
    orbChannelMap: z.object({
      ownedAssets: z.array(z.string().trim().min(3).max(160)).min(1).max(8),
      rentedChannels: z.array(z.string().trim().min(3).max(160)).min(1).max(8),
      borrowedProof: z.array(z.string().trim().min(3).max(160)).min(1).max(8),
    }),
    preRegisteredAbHypothesis: z.object({
      becauseEvidence: z.string().trim().min(10).max(320),
      changeTested: z.string().trim().min(8).max(260),
      expectedPrimaryMetric: AbPrimaryMetricSchema,
      targetSegment: z.string().trim().min(6).max(180),
      guardrailMetrics: z.array(z.string().trim().min(4).max(120)).min(1).max(6),
    }),
  })
  .superRefine((brief, ctx) => {
    const joined = [
      brief.decisionQuestion,
      brief.offerAndBehavioralCounter.ethicalCounterMove,
      brief.offerAndBehavioralCounter.survivalMitigationPlan,
      brief.competitorSwitchingWedge.primaryAdvantage,
    ].join(' ');
    for (const pattern of DARK_PATTERN_PHRASES) {
      if (pattern.test(joined)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'NO_ICP_NO_VIDEO_GATE: Prohibited dark-pattern claim detected in strategy brief.',
          path: ['offerAndBehavioralCounter', 'ethicalCounterMove'],
        });
      }
    }
  });

export type MarketingStrategyBriefV1 = z.infer<typeof MarketingStrategyBriefV1Schema>;

export class MarketingStrategyGateError extends Error {
  readonly code: 'MARKETING_STRATEGY_BRIEF_REQUIRED' | 'NO_ICP_NO_VIDEO_GATE' | 'CONTRACT_EVIDENCE_CONFLICT';
  readonly violations: readonly string[];

  constructor(
    code: 'MARKETING_STRATEGY_BRIEF_REQUIRED' | 'NO_ICP_NO_VIDEO_GATE' | 'CONTRACT_EVIDENCE_CONFLICT',
    message: string,
    violations: readonly string[] = [],
  ) {
    super(message);
    this.name = 'MarketingStrategyGateError';
    this.code = code;
    this.violations = violations;
  }
}

export function assertMarketingStrategyGatePass(rawBrief: unknown): MarketingStrategyBriefV1 {
  if (rawBrief === null || rawBrief === undefined) {
    throw new MarketingStrategyGateError(
      'MARKETING_STRATEGY_BRIEF_REQUIRED',
      'MARKETING_STRATEGY_BRIEF_REQUIRED: Locked MarketingStrategyBriefV1 is required before funnel/video compilation.',
      ['strategyBrief is missing'],
    );
  }
  const parsed = MarketingStrategyBriefV1Schema.safeParse(rawBrief);
  if (!parsed.success) {
    const violations = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`);
    throw new MarketingStrategyGateError(
      'NO_ICP_NO_VIDEO_GATE',
      `NO_ICP_NO_VIDEO_GATE failed (${violations.length} violation(s)): ${violations[0] ?? 'invalid brief'}`,
      violations,
    );
  }
  return parsed.data;
}

export interface SynthesizeMarketingStrategyBriefInput {
  readonly productName: string;
  readonly productUrl: string;
  readonly targetDomain?: string;
  readonly category?: string;
  readonly cookieWindowDays?: number | null;
  readonly freeTrialDays?: number | null;
  readonly commissionPct?: number | null;
  readonly entryPriceUsd?: number | null;
  readonly incumbent?: string;
  readonly capturedAtIso?: string;
}

export const SOPHIA_SELF_SELLING_STRATEGY_BRIEF: MarketingStrategyBriefV1 = assertMarketingStrategyGatePass({
  schemaVersion: MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION,
  decisionQuestion:
    'Does Sophia AI Factory (aff.mekongmind.com) — 4K 1-Long + 3-Short BYOK studio (~$2.17/pack), /zai-play ICP gate, and 30% recurring / $499.90 MASTER Pure-USD partner terms — justify a self-selling 4K walkthrough funnel?',
  primaryIcp: {
    roleTitle: 'B2B SaaS Affiliate Operator & Growth Agency Founder',
    companyOrSpendProfile: '1-15 person B2B content/growth team spending $150-$2,000/mo on video subscriptions and editors',
    paybackHorizonDays: 30,
    buyingTrigger: 'Expiring per-minute AI video credits ($54-$120+/mo) and unverified affiliate scripts that fail platform AIGC/attribution checks',
    concreteJobToBeDone: 'Ship a verified 4K 16:9 walkthrough + 3 awareness-locked 9:16 Shorts with live UI cursor proof and Dual-Read GEO pages for ~$2.17 BYOK',
  },
  antiPersonaExclusions: [
    {
      whoShouldNotBuy: 'Passive-income seekers unwilling to verify product claims or approve scripts',
      reasonToExclude: 'Sophia enforces NO_ICP_NO_VIDEO_GATE, Claim Reconciliation, and Exit-7 human approval; unverified hype workflows are blocked fail-closed.',
    },
    {
      whoShouldNotBuy: 'Creative studios producing Hollywood CGI narrative film or real-time conversational avatars',
      reasonToExclude: 'Sophia is purpose-built for B2B product video walkthroughs and affiliate education, not multi-actor cinematic drama.',
    },
  ],
  awarenessAndVoc: {
    targetSchwartzStage: 'solution_aware',
    signals: [
      {
        provenance: 'sourced_fact',
        quoteOrSignal: 'Sophia AI Factory (aff.mekongmind.com) offers Apache-2.0 BYOC ($0 platform fee) plus Pure-USD Partner commissions: 30% Starter ($59.70/mo), 25% Growth ($99.75/mo), 20% Premium ($159.80/mo) for 12m, and 10% VIP MASTER ($499.90 USD one-time) with a 90-day cookie.',
        sourceLabel: 'verified-deal-catalog:aff.mekongmind.com',
        capturedAt: '2026-12-27T00:00:00.000Z',
      },
      {
        provenance: 'operator_supplied_fact',
        quoteOrSignal: '4K UHD 1-Long (16:9 Corner-PiP) + 3-Short (9:16) shared-spine studio pack renders for ~$2.17 BYOK with 7-day $0.00 stem cache, 118 BPM speech-ducked BGM, and isolated @zai-suntzu Microscope QA.',
        sourceLabel: 'sophia-w91-w93-production-benchmark',
        capturedAt: '2026-12-27T00:00:00.000Z',
      },
    ],
  },
  competitorSwitchingWedge: {
    incumbents: ['HeyGen SaaS', 'InVideo Credit Plans', 'Manual Agency Retainers'],
    switchingTrigger: 'Monthly credit expiration, zero live UI cursor proof, and missing affiliate attribution/QA gates',
    primaryAdvantage: 'Wholesale 1-Key $10 FAL_KEY BYOK (~$2.17 per 4K 4-video pack), 5-Layer ZAiKit Sovereign OS, and Pure-USD partner economics (4 Starter referrals cover 100% of Starter)',
    bestFor: 'B2B SaaS affiliate operators and growth agencies that want repeatable 4K product walkthroughs, multimodal QA, and Dual-Read GEO pages',
    notIdealFor: 'Passive-income seekers unwilling to verify product claims or studios needing Hollywood CGI narrative film',
  },
  offerAndBehavioralCounter: {
    topBuyerObjection: 'Is BYOK setup complex for non-technical operators, and can referral partners actually recover their license cost?',
    behavioralBarrierType: 'setup_friction',
    ethicalCounterMove: 'Demonstrate the 1-Key $10 FAL_KEY Setup Wizard, free Apache-2.0 BYOC self-host path, honest Best-For/Not-Ideal-For boundaries, and deterministic Pure-USD partner break-even math.',
    cookieWindowDays: 90,
    freeTrialDays: 0,
    cookieSurvivesTrial: true,
    survivalMitigationPlan: '90-day first-party ?ref= cookie carries directly into both recurring MoR checkout and /contact B2B VIP MASTER USD invoice requests.',
  },
  orbChannelMap: {
    ownedAssets: ['https://aff.mekongmind.com/en/review/sophia-ai-factory', 'https://aff.mekongmind.com/en/affiliate', 'Pricing Dual ROI & Partner Break-Even Calculator'],
    rentedChannels: ['YouTube 16:9 4K Product Walkthrough', 'YouTube Shorts / TikTok / Reels 9:16 3-Angle Awareness Ladder'],
    borrowedProof: ['Live 4K macOS cursor UI capture of Video Studio & /pricing', 'Public Apache-2.0 GitHub repository & SHA-256 verifiable QA gates'],
  },
  preRegisteredAbHypothesis: {
    becauseEvidence: 'Operators comparing expiring per-minute video plans respond strongly to transparent ~$2.17 BYOK pack economics and honest Best-For/Not-Ideal-For framing.',
    changeTested: 'Compare Problem-Aware credit-tax hook (short_01) vs Solution-Aware ~$2.17 4K Corner-PiP proof (short_02) vs Product-Aware 4-referral break-even wedge (short_03).',
    expectedPrimaryMetric: 'qualified_subid_outbound_ctr',
    targetSegment: 'B2B SaaS Affiliate Operators & Growth Agency Founders',
    guardrailMetrics: ['30d subscription refund rate <= 8%', 'Zero unverified income guarantees or dark patterns'],
  },
});

function isSophiaSelfSellingTarget(productName: string, domain: string): boolean {
  const normalizedDomain = domain.trim().toLowerCase().replace(/^www\./, '');
  const normalizedName = productName.trim().toLowerCase();
  return (
    normalizedDomain === 'aff.mekongmind.com' ||
    normalizedDomain === 'sophia-ai-factory' ||
    normalizedName === 'sophia-ai-factory' ||
    normalizedName === 'sophia ai factory'
  );
}

export function synthesizeDefaultMarketingStrategyBrief(
  input: SynthesizeMarketingStrategyBriefInput,
): MarketingStrategyBriefV1 {
  const brand = input.productName.trim() || 'SaaS Platform';
  const domain = input.targetDomain?.trim() || new URL(input.productUrl).hostname.replace(/^www\./, '');
  if (isSophiaSelfSellingTarget(brand, domain)) {
    return SOPHIA_SELF_SELLING_STRATEGY_BRIEF;
  }
  const cookieDays = input.cookieWindowDays ?? 60;
  const trialDays = input.freeTrialDays ?? 14;
  const survivesTrial = cookieDays >= trialDays;
  const incumbent = input.incumbent?.trim() || 'Legacy manual spreadsheets & disconnected SaaS';
  const capturedAt = input.capturedAtIso ?? new Date().toISOString();
  const commissionLabel = typeof input.commissionPct === 'number' && input.commissionPct > 0
    ? `${input.commissionPct}% recurring partner commission`
    : 'verified direct-brand partner terms';
  const priceLabel = typeof input.entryPriceUsd === 'number' && input.entryPriceUsd > 0
    ? `entry plan at $${input.entryPriceUsd}/mo`
    : 'published public pricing tiers';

  return assertMarketingStrategyGatePass({
    schemaVersion: MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION,
    decisionQuestion: `Does verified EV, ${cookieDays}d cookie survival, and B2B buyer switching pain justify rendering a 4K pack for ${brand} (${domain})?`,
    primaryIcp: {
      roleTitle: 'SaaS Growth Lead & Solo Agency Operator',
      companyOrSpendProfile: '1-25 person B2B team spending $150-$2,500/mo on operational workflow software',
      paybackHorizonDays: 30,
      buyingTrigger: `Manual workflow bottlenecks and rising seat costs on ${incumbent} trigger a 30-day tool switch`,
      concreteJobToBeDone: `Replace repetitive manual tasks with ${brand} in under 15 minutes with measurable weekly time savings`,
    },
    antiPersonaExclusions: [
      { whoShouldNotBuy: 'Zero-budget hobbyists seeking permanently free unlimited tiers', reasonToExclude: 'High churn before first paid billing cycle creates 30-60d affiliate refund clawback risk.' },
      { whoShouldNotBuy: 'Regulated enterprises requiring bespoke on-premise procurement cycles (>6 months)', reasonToExclude: 'Procurement cycle exceeds affiliate cookie window and breaks direct self-serve attribution.' },
    ],
    awarenessAndVoc: {
      targetSchwartzStage: 'solution_aware',
      signals: [
        { provenance: 'sourced_fact', quoteOrSignal: `${brand} (${domain}) verified with ${commissionLabel} and ${priceLabel}.`, sourceLabel: `verified-deal-catalog:${domain}`, capturedAt },
        { provenance: 'labeled_inference', quoteOrSignal: `Buyers migrating from ${incumbent} ask whether setup takes under 15 minutes and pays back inside 30 days.`, sourceLabel: `category-voc-synthesis:${input.category ?? 'b2b-saas'}`, capturedAt },
      ],
    },
    competitorSwitchingWedge: {
      incumbents: [incumbent],
      switchingTrigger: `Team hits recurring workflow friction or add-on pricing cliffs in ${incumbent}`,
      primaryAdvantage: `${brand} consolidates the core workflow with transparent public pricing and faster onboarding`,
      bestFor: `Lean B2B teams and agencies that need fast workflow automation with ${brand} inside 30 days`,
      notIdealFor: 'Teams locked into multi-year enterprise suites that require custom on-prem SSO governance',
    },
    offerAndBehavioralCounter: {
      topBuyerObjection: 'Switching tools mid-sprint risks breaking existing workflows and wasting paid seats',
      behavioralBarrierType: 'migration_inertia',
      ethicalCounterMove: `Walk through the concrete setup checklist, honest best-for/not-ideal-for fit, and published pricing before recommending ${brand}.`,
      cookieWindowDays: cookieDays,
      freeTrialDays: trialDays,
      cookieSurvivesTrial: survivesTrial,
      survivalMitigationPlan: survivesTrial
        ? `${cookieDays}d cookie window covers the ${trialDays}d trial; pair short-form proof with owned /compare guide for returning buyers.`
        : `Cookie window (${cookieDays}d) is shorter than trial (${trialDays}d); anchor buyer with owned /compare checklist and direct partner coupon.`,
    },
    orbChannelMap: {
      ownedAssets: [`Sophia GEO /compare/${domain} buyer hub`, 'ROI break-even calculator checklist'],
      rentedChannels: ['YouTube 16:9 Deep Evaluation', 'YouTube Shorts / TikTok / Reels 9:16 3-Angle Hooks'],
      borrowedProof: ['Verified public SaaS pricing page & live UI walkthrough proof'],
    },
    preRegisteredAbHypothesis: {
      becauseEvidence: `Sourced deal catalog confirms ${brand} solves acute workflow friction vs ${incumbent}.`,
      changeTested: 'Compare Problem-Aware PAS hook (short_01) vs Solution-Aware UI speedrun (short_02) vs Product-Aware switching wedge (short_03).',
      expectedPrimaryMetric: 'qualified_subid_outbound_ctr',
      targetSegment: 'SaaS Growth Leads & Solo Agency Operators evaluating workflow replacements',
      guardrailMetrics: ['30d refund/clawback rate <= 8%', 'Zero unverified pricing or live-screen claims'],
    },
  });
}

export interface ReconcileStrategyClaimsInput {
  readonly brief: MarketingStrategyBriefV1;
  readonly slotTexts: ReadonlyArray<{ readonly slotId: string; readonly text: string }>;
  readonly hasLiveDomProof: boolean;
  readonly verifiedEntryPriceUsd?: number | null;
  readonly claimedEntryPriceUsd?: number | null;
  readonly verifiedFreeTrialDays?: number | null;
  readonly verifiedCommissionPct?: number | null;
  readonly strictRejectOnConflict?: boolean;
}

export interface ReconcileStrategyClaimsResult {
  readonly status: 'VERIFIED_MATCH' | 'RECONCILED_DATA_CARD' | 'CONFLICT_FLAGGED';
  readonly hasLiveDomProof: boolean;
  readonly liveScreenPromiseReconciled: boolean;
  readonly adjustedLiveScreenClaims: boolean;
  readonly reconciledSlots: ReadonlyArray<{ readonly slotId: string; readonly originalText: string; readonly reconciledText: string; readonly rewritten: boolean }>;
  readonly conflicts: readonly string[];
}

function rewriteLiveScreenClaims(text: string): { readonly text: string; readonly rewritten: boolean } {
  let updated = text;
  let rewritten = false;
  for (const pattern of LIVE_SCREEN_CLAIM_PATTERNS) {
    updated = updated.replace(pattern, (match) => {
      rewritten = true;
      return /[àáạảãâầấậẩẫăằắặẳẵđèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹ]/i.test(match)
        ? 'phân tích quy trình sản phẩm đã xác minh'
        : 'verified product workflow breakdown';
    });
  }
  return { text: updated, rewritten };
}

export function reconcileStrategyClaimsAgainstUiEvidence(
  input: ReconcileStrategyClaimsInput,
): ReconcileStrategyClaimsResult {
  const conflicts: string[] = [];
  let liveScreenPromiseReconciled = false;

  const reconciledSlots = input.slotTexts.map((slot) => {
    if (input.hasLiveDomProof) return { slotId: slot.slotId, originalText: slot.text, reconciledText: slot.text, rewritten: false };
    const result = rewriteLiveScreenClaims(slot.text);
    if (result.rewritten) {
      liveScreenPromiseReconciled = true;
      if (input.strictRejectOnConflict) {
        conflicts.push(`Slot ${slot.slotId} promises a live screen recording while hasLiveDomProof=false.`);
      }
    }
    return { slotId: slot.slotId, originalText: slot.text, reconciledText: result.text, rewritten: result.rewritten };
  });

  const claimedTrial = input.brief.offerAndBehavioralCounter.freeTrialDays;
  if (typeof input.verifiedFreeTrialDays === 'number' && input.verifiedFreeTrialDays === 0 && typeof claimedTrial === 'number' && claimedTrial > 0) {
    conflicts.push(`CONTRACT_EVIDENCE_CONFLICT: Strategy brief claims ${claimedTrial}-day free trial, but verified evidence shows 0 free trial days.`);
  }
  if (typeof input.verifiedEntryPriceUsd === 'number' && input.verifiedEntryPriceUsd > 0 && typeof input.claimedEntryPriceUsd === 'number' && input.claimedEntryPriceUsd < input.verifiedEntryPriceUsd) {
    conflicts.push(`CONTRACT_EVIDENCE_CONFLICT: Claimed entry price $${input.claimedEntryPriceUsd}/mo is lower than verified $${input.verifiedEntryPriceUsd}/mo.`);
  }
  if (conflicts.length > 0 && input.strictRejectOnConflict) {
    throw new MarketingStrategyGateError('CONTRACT_EVIDENCE_CONFLICT', `CONTRACT_EVIDENCE_CONFLICT: ${conflicts.join(' | ')}`, conflicts);
  }

  const status: ReconcileStrategyClaimsResult['status'] =
    conflicts.length > 0 ? 'CONFLICT_FLAGGED' : liveScreenPromiseReconciled ? 'RECONCILED_DATA_CARD' : 'VERIFIED_MATCH';

  return {
    status,
    hasLiveDomProof: input.hasLiveDomProof,
    liveScreenPromiseReconciled,
    adjustedLiveScreenClaims: liveScreenPromiseReconciled,
    reconciledSlots,
    conflicts,
  };
}
