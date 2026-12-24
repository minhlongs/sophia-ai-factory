/**
 * Helper functions and shared types for Pilot Affiliate Campaign generation.
 *
 * Handles offer brief mapping, simulated campaign stubs, live BYOK auth/consent
 * gates, and conservative failure/refund accounting.
 *
 * @module land/first-value/pilot-affiliate-campaign-live-helpers
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  buildSimulatedAffiliateCampaignPack,
  type AffiliateCampaignPack,
  type AffiliateOfferBrief,
  type resolveEffectiveContentLanguage,
} from '@/seed/ai/affiliate-campaign-prompt';
import type { GenerateAffiliateCampaignInput } from '@/seed/ai/affiliate-campaign-generator';
import { InvalidScriptStructureError } from '@/seed/ai/script-generator';
import {
  isPilotLiveInferenceEnabled,
  PILOT_POLICY_VERSION,
  resolvePilotCostControls,
  resolvePilotFinancingMode,
  type PilotEnvSource,
} from '@/seed/pilot/pilot-access-policy';
import {
  ProviderInvalidKeyError,
  ProviderQuotaExceededError,
} from '@/seed/services/errors';
import { getProvenanceLabel } from '@/tree/first-value/first-value-contract';
import {
  insertPilotAffiliateCampaign,
  type getPilotAffiliateOfferById,
  type PilotAffiliateOfferRecord,
} from '@/tree/first-value/pilot-affiliate-studio-repo';
import {
  clearPilotInFlightLock,
  getPilotConsent,
  releasePilotGenerationSlot,
} from '@/tree/first-value/pilot-state-repo';
import {
  jsonPrivate,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import { safeRecordPilotEvent, type PilotLiveUser } from './first-value-pilot-actions';

export interface AffiliateStudioActionDeps {
  readonly env?: PilotEnvSource;
  readonly lookupOpenRouterByokKey?: (userId: string) => Promise<string | null>;
  readonly generateLiveAffiliateCampaign?: (
    input: GenerateAffiliateCampaignInput,
  ) => Promise<AffiliateCampaignPack>;
  readonly nowMs?: () => number;
}

export type AffiliateOfferRecord = NonNullable<
  Awaited<ReturnType<typeof getPilotAffiliateOfferById>>
>;

export type LivePilotCostConfig = Extract<
  ReturnType<typeof resolvePilotCostControls>,
  { ok: true }
>['config'];

export function toOfferBrief(offer: PilotAffiliateOfferRecord): AffiliateOfferBrief {
  return {
    vertical: offer.vertical,
    productName: offer.productName,
    officialWebsiteUrl: offer.officialWebsiteUrl,
    referralUrl: offer.referralUrl,
    commissionTerms: offer.commissionTerms,
    targetAudience: offer.targetAudience,
    targetMarket: offer.targetMarket,
    productInfoSource: offer.productInfoSource,
  };
}

export async function handleSimulatedAffiliateCampaign(
  d1: D1Database,
  args: {
    readonly user: PilotLiveUser;
    readonly payload: Extract<FirstValuePostPayload, { action: 'generate_affiliate_campaign' }>;
    readonly offer: AffiliateOfferRecord;
    readonly idempotencyKey: string;
    readonly payloadHash: string;
    readonly effectiveContentLanguage: ReturnType<typeof resolveEffectiveContentLanguage>;
    readonly env: NonNullable<AffiliateStudioActionDeps['env']>;
    readonly nowIso: string;
  },
): Promise<NextResponse> {
  const { user, payload, offer, idempotencyKey, payloadHash, effectiveContentLanguage, env, nowIso } =
    args;
  if (isPilotLiveInferenceEnabled(env)) {
    return jsonPrivate(
      {
        code: 'SIMULATED_STUB_DISABLED_IN_LIVE_PILOT',
        error:
          'Simulated stub generation is disabled when live BYOK inference is active. Connect your OpenRouter API key to generate a real AI campaign. / Chế độ tạo mẫu giả lập đã tắt trên môi trường AI thật. Vui lòng kết nối khóa OpenRouter cá nhân để tạo chiến dịch.',
      },
      403,
    );
  }
  const pack = buildSimulatedAffiliateCampaignPack(
    toOfferBrief(offer),
    payload.durationSec,
    effectiveContentLanguage,
  );
  const saved = await insertPilotAffiliateCampaign(d1, {
    id: `pcmp_${crypto.randomUUID()}`,
    orgId: payload.orgId,
    userId: user.id,
    offerId: offer.id,
    idempotencyKey,
    payloadHash,
    vertical: offer.vertical,
    campaignName: pack.campaignTitle,
    referralUrl: offer.referralUrl,
    targetMarket: offer.targetMarket,
    provenance: 'fixture_simulated',
    provenanceLabel: getProvenanceLabel('fixture_simulated'),
    pack,
    estimatedAiCostMicroUsd: 0,
    nowIso,
  });
  if (saved.outcome === 'conflict') {
    return jsonPrivate(
      { code: 'IDEMPOTENCY_PAYLOAD_CONFLICT', error: 'Idempotency key conflict' },
      409,
    );
  }
  return jsonPrivate(
    {
      campaign: saved.record,
      idempotentReplay: saved.outcome === 'replayed',
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    saved.outcome === 'created' ? 201 : 200,
  );
}

export async function resolveLiveAffiliateCampaignAuth(
  d1: D1Database,
  userId: string,
  orgId: string,
  env: NonNullable<AffiliateStudioActionDeps['env']>,
  deps: AffiliateStudioActionDeps,
): Promise<
  | {
      readonly ok: true;
      readonly costConfig: LivePilotCostConfig;
      readonly apiKey: string;
      readonly generateLiveAffiliateCampaign: NonNullable<
        AffiliateStudioActionDeps['generateLiveAffiliateCampaign']
      >;
    }
  | { readonly ok: false; readonly response: NextResponse }
> {
  if (!isPilotLiveInferenceEnabled(env)) {
    return {
      ok: false,
      response: jsonPrivate(
        { code: 'LIVE_INFERENCE_DISABLED', error: 'Live provider inference is disabled' },
        403,
      ),
    };
  }
  const costControls = resolvePilotCostControls(env);
  if (!costControls.ok) {
    return {
      ok: false,
      response: jsonPrivate(
        { code: 'PILOT_COST_CONTROLS_UNCONFIGURED', error: 'Pilot cost controls unconfigured' },
        503,
      ),
    };
  }
  if (resolvePilotFinancingMode(env) !== 'CUSTOMER_BYOK') {
    return {
      ok: false,
      response: jsonPrivate(
        { code: 'CUSTOMER_BYOK_REQUIRED', error: 'Customer BYOK mode is required' },
        403,
      ),
    };
  }

  const consent = await getPilotConsent(d1, { orgId, userId });
  if (!consent || consent.policyVersion !== PILOT_POLICY_VERSION) {
    return {
      ok: false,
      response: jsonPrivate(
        {
          code: 'PILOT_CONSENT_REQUIRED',
          error:
            'Please accept the beta privacy and pilot terms before generating a campaign. / Vui lòng đồng ý điều khoản thử nghiệm trước khi tạo chiến dịch.',
        },
        403,
      ),
    };
  }

  const byokKey = deps.lookupOpenRouterByokKey
    ? await deps.lookupOpenRouterByokKey(userId).catch(() => null)
    : null;
  if (!byokKey || byokKey.trim().length < 10 || !deps.generateLiveAffiliateCampaign) {
    return {
      ok: false,
      response: jsonPrivate(
        {
          code: 'BYOK_KEY_REQUIRED',
          error:
            'A valid customer OpenRouter API key is required in Step 1. / Vui lòng kết nối khóa API OpenRouter hợp lệ của bạn ở Bước 1.',
        },
        422,
      ),
    };
  }

  return {
    ok: true,
    costConfig: costControls.config,
    apiKey: byokKey.trim(),
    generateLiveAffiliateCampaign: deps.generateLiveAffiliateCampaign,
  };
}

export async function handleLiveAffiliateCampaignFailure(
  d1: D1Database,
  args: {
    readonly orgId: string;
    readonly userId: string;
    readonly nowIso: string;
    readonly costConfig: LivePilotCostConfig;
    readonly lockUntilMs: number;
    readonly err: unknown;
  },
): Promise<NextResponse> {
  const { orgId, userId, nowIso, costConfig, lockUntilMs, err } = args;
  const preCharge =
    err instanceof ProviderInvalidKeyError || err instanceof ProviderQuotaExceededError;
  if (preCharge) {
    await releasePilotGenerationSlot(d1, {
      orgId,
      userId,
      nowIso,
      refundEstimatedSpendMicroUsd: costConfig.estimatedCostPerAttemptMicroUsd,
      expectedLockUntilMs: lockUntilMs,
    }).catch(() => {});
  } else {
    await clearPilotInFlightLock(d1, {
      orgId,
      userId,
      nowIso,
      expectedLockUntilMs: lockUntilMs,
    }).catch(() => {});
  }
  const failureCode =
    err instanceof ProviderInvalidKeyError
      ? 'PROVIDER_KEY_INVALID'
      : err instanceof ProviderQuotaExceededError
        ? 'PROVIDER_QUOTA_EXCEEDED'
        : err instanceof InvalidScriptStructureError
          ? 'INVALID_CAMPAIGN_PACK'
          : 'PROVIDER_GENERATION_FAILED';
  await safeRecordPilotEvent(d1, {
    orgId,
    userId,
    eventName: 'GENERATION_FAILED',
    metadata: { failureCode, quotaRefunded: preCharge },
    nowIso,
  });
  return jsonPrivate(
    {
      code: failureCode,
      quotaRefunded: preCharge,
      error:
        failureCode === 'PROVIDER_KEY_INVALID'
          ? 'Your OpenRouter API key is invalid or revoked (quota not charged). / Khóa OpenRouter không hợp lệ hoặc đã thu hồi (không trừ lượt).'
          : failureCode === 'PROVIDER_QUOTA_EXCEEDED'
            ? 'Your OpenRouter account has exhausted credits (quota not charged). / Tài khoản OpenRouter đã hết tín dụng (không trừ lượt).'
            : err instanceof Error
              ? err.message
              : 'Campaign generation failed.',
    },
    failureCode === 'PROVIDER_KEY_INVALID' ? 422 : 502,
  );
}
