/**
 * Live-provider helper functions and shared types for Customer Pilot actions.
 *
 * Enforces single active financing mode (no BYOK->Founder fallback), fail-closed
 * cost controls, atomic spend & concurrency locks, and conservative failure accounting.
 *
 * @module land/first-value/first-value-pilot-live-helpers
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  InvalidScriptStructureError,
  type ScriptOutput,
} from '@/seed/ai/script-generator';
import {
  isPilotLiveInferenceEnabled,
  PILOT_POLICY_VERSION,
  resolvePilotCostControls,
  resolvePilotFinancingMode,
  resolvePilotSponsoredOpenRouterKey,
  type PilotEnvSource,
  type PilotEventName,
  type PilotFundingMode,
} from '@/seed/pilot/pilot-access-policy';
import {
  ProviderInvalidKeyError,
  ProviderQuotaExceededError,
} from '@/seed/services/errors';
import {
  clearPilotInFlightLock,
  getPilotConsent,
  recordPilotEvent,
  releasePilotGenerationSlot,
  type reservePilotGenerationSlot,
} from '@/tree/first-value/pilot-state-repo';
import { jsonPrivate } from './first-value-http-schemas';

export interface PilotLiveUser {
  readonly id: string;
  readonly email?: string | null;
}

export interface LiveScriptGeneratorInput {
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly referenceScript?: string;
  readonly userId: string;
  readonly apiKey: string;
  readonly model?: string;
  readonly maxTokens?: number;
  readonly maxRetries?: number;
  readonly timeoutMs?: number;
  readonly referer?: string;
}

export interface PilotRuntimeDeps {
  readonly env?: PilotEnvSource;
  readonly lookupOpenRouterByokKey?: (userId: string) => Promise<string | null>;
  readonly generateLiveScript?: (input: LiveScriptGeneratorInput) => Promise<ScriptOutput>;
  readonly nowMs?: () => number;
}

export type PilotCostConfig = Extract<
  ReturnType<typeof resolvePilotCostControls>,
  { ok: true }
>['config'];

export type PilotReservationResult = Awaited<ReturnType<typeof reservePilotGenerationSlot>>;
export type PilotRejectedReservation = Exclude<PilotReservationResult, { outcome: 'reserved' }>;

export async function safeRecordPilotEvent(
  d1: D1Database,
  input: {
    readonly orgId: string;
    readonly userId: string;
    readonly eventName: PilotEventName;
    readonly artifactId?: string | null;
    readonly metadata?: Readonly<Record<string, string | number | boolean | null>>;
    readonly nowIso: string;
  },
): Promise<void> {
  try {
    await recordPilotEvent(d1, input);
  } catch {
    // Non-blocking telemetry when pilot tables are not migrated on non-pilot envs
  }
}

export async function resolveLiveFundingCredentials(
  financingMode: Exclude<ReturnType<typeof resolvePilotFinancingMode>, 'DISABLED'>,
  env: NonNullable<PilotRuntimeDeps['env']>,
  userId: string,
  deps: PilotRuntimeDeps,
): Promise<{ fundingMode: PilotFundingMode; resolvedApiKey: string | null }> {
  // Single active financing mode: NEVER fall back from customer BYOK to Founder-sponsored key.
  if (financingMode === 'FOUNDER_SPONSORED') {
    const sponsoredKey = resolvePilotSponsoredOpenRouterKey(env);
    return sponsoredKey
      ? { fundingMode: 'founder_sponsored', resolvedApiKey: sponsoredKey }
      : { fundingMode: 'none', resolvedApiKey: null };
  }
  const byokKey = deps.lookupOpenRouterByokKey
    ? await deps.lookupOpenRouterByokKey(userId).catch(() => null)
    : null;
  if (byokKey && byokKey.trim().length >= 10) {
    return { fundingMode: 'customer_byok', resolvedApiKey: byokKey.trim() };
  }
  return { fundingMode: 'none', resolvedApiKey: null };
}

export async function resolveLiveReviewProviderAuth(
  d1: D1Database,
  userId: string,
  orgId: string,
  env: NonNullable<PilotRuntimeDeps['env']>,
  deps: PilotRuntimeDeps,
): Promise<
  | {
      readonly ok: true;
      readonly costConfig: PilotCostConfig;
      readonly fundingMode: PilotFundingMode;
      readonly resolvedApiKey: string;
      readonly generateLiveScript: NonNullable<PilotRuntimeDeps['generateLiveScript']>;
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

  const costValidation = resolvePilotCostControls(env);
  if (!costValidation.ok) {
    return {
      ok: false,
      response: jsonPrivate(
        {
          code: 'PILOT_COST_CONTROLS_UNCONFIGURED',
          error:
            'Pilot cost controls are not configured. Live generation is blocked fail-closed. / Chưa cấu hình giới hạn chi phí thử nghiệm. Hệ thống đã chặn tạo kịch bản an toàn.',
          missingOrInvalid: costValidation.missingOrInvalid,
        },
        503,
      ),
    };
  }

  const financingMode = resolvePilotFinancingMode(env);
  if (financingMode === 'DISABLED') {
    return {
      ok: false,
      response: jsonPrivate(
        {
          code: 'PILOT_FINANCING_DISABLED',
          error:
            'Pilot AI financing mode is disabled. / Chế độ tài trợ AI cho bản thử nghiệm đang tắt.',
        },
        503,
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
            'Please accept the beta privacy and pilot terms before generating a script. / Vui lòng đồng ý điều khoản thử nghiệm và quyền riêng tư trước khi tạo kịch bản.',
        },
        403,
      ),
    };
  }

  const { fundingMode, resolvedApiKey } = await resolveLiveFundingCredentials(
    financingMode,
    env,
    userId,
    deps,
  );

  if (!resolvedApiKey || !deps.generateLiveScript) {
    const isByok = financingMode === 'CUSTOMER_BYOK';
    return {
      ok: false,
      response: jsonPrivate(
        {
          code: isByok ? 'BYOK_KEY_REQUIRED' : 'PILOT_PROVIDER_NOT_CONFIGURED',
          error: isByok
            ? 'A valid customer OpenRouter API key is required. / Cần khóa API OpenRouter hợp lệ của bạn để tiếp tục.'
            : 'No AI provider key is configured for this pilot. / Chưa cấu hình khóa nhà cung cấp AI cho bản thử nghiệm.',
        },
        isByok ? 422 : 503,
      ),
    };
  }

  return {
    ok: true,
    costConfig: costValidation.config,
    fundingMode,
    resolvedApiKey,
    generateLiveScript: deps.generateLiveScript,
  };
}

export function buildReservationRejectionResponse(
  reservation: PilotRejectedReservation,
): NextResponse {
  switch (reservation.outcome) {
    case 'quota_exceeded':
      return jsonPrivate(
        {
          code: 'PILOT_QUOTA_EXCEEDED',
          error:
            'You have reached the pilot script generation limit. Please contact support if you need more quota. / Bạn đã đạt giới hạn tạo kịch bản của bản thử nghiệm.',
          quota: reservation.quota,
        },
        429,
      );
    case 'spend_limit_exceeded':
      return jsonPrivate(
        {
          code: 'PILOT_SPEND_LIMIT_EXCEEDED',
          error:
            'The pilot safety budget cap has been reached. Please contact support to continue. / Đã đạt ngưỡng ngân sách an toàn của bản thử nghiệm. Vui lòng liên hệ hỗ trợ.',
          quota: reservation.quota,
        },
        429,
      );
    case 'in_flight':
      return jsonPrivate(
        {
          code: 'PILOT_GENERATION_IN_PROGRESS',
          error:
            'A script generation is already in progress. Please wait for it to finish. / Hệ thống đang tạo một kịch bản khác. Vui lòng đợi hoàn tất.',
          retryAfterSec: reservation.retryAfterSec,
          quota: reservation.quota,
        },
        429,
      );
    case 'rate_limited':
      return jsonPrivate(
        {
          code: 'PILOT_RATE_LIMITED',
          error: `Please wait ${reservation.retryAfterSec}s before generating another script. / Vui lòng đợi ${reservation.retryAfterSec} giây trước khi tạo kịch bản tiếp theo.`,
          retryAfterSec: reservation.retryAfterSec,
          quota: reservation.quota,
        },
        429,
      );
  }
}

export async function handleLiveScriptGenerationError(
  d1: D1Database,
  args: {
    readonly orgId: string;
    readonly userId: string;
    readonly nowIso: string;
    readonly fundingMode: PilotFundingMode;
    readonly costConfig: PilotCostConfig;
    readonly lockUntilMs: number;
    readonly err: unknown;
  },
): Promise<NextResponse> {
  const { orgId, userId, nowIso, fundingMode, costConfig, lockUntilMs, err } = args;
  const isConfirmedPreChargeRejection =
    err instanceof ProviderInvalidKeyError || err instanceof ProviderQuotaExceededError;

  if (isConfirmedPreChargeRejection) {
    await releasePilotGenerationSlot(d1, {
      orgId,
      userId,
      nowIso,
      refundEstimatedSpendMicroUsd: costConfig.estimatedCostPerAttemptMicroUsd,
      expectedLockUntilMs: lockUntilMs,
    }).catch(() => {});
  } else {
    // Conservative charged-failure accounting: clear concurrency lock but retain
    // quota & estimated spend when the provider may have billed the attempt.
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
          ? 'INVALID_SCRIPT_STRUCTURE'
          : 'PROVIDER_GENERATION_FAILED';

  await safeRecordPilotEvent(d1, {
    orgId,
    userId,
    eventName: 'GENERATION_FAILED',
    metadata: {
      failureCode,
      fundingMode,
      quotaRefunded: isConfirmedPreChargeRejection,
    },
    nowIso,
  });

  const status = failureCode === 'PROVIDER_KEY_INVALID' ? 422 : 502;
  const errorMessage =
    failureCode === 'PROVIDER_KEY_INVALID'
      ? 'Your OpenRouter API key is invalid or has been revoked (this attempt did not use your pilot quota). Please click "Replace Key" in Step 1 to enter a valid key. / Khóa API OpenRouter của bạn không hợp lệ hoặc đã bị thu hồi (không trừ lượt tạo thử nghiệm). Vui lòng bấm "Đổi khóa khác" ở mục số 1 để cập nhật khóa mới.'
      : failureCode === 'PROVIDER_QUOTA_EXCEEDED'
        ? 'Your OpenRouter account or API key has run out of credits or reached its spending limit (this attempt did not use your pilot quota). Please top up or adjust your key limit on openrouter.ai and try again. / Tài khoản hoặc khóa OpenRouter của bạn đã hết tín dụng (credit) hoặc chạm giới hạn chi tiêu (không trừ lượt tạo thử nghiệm). Vui lòng nạp thêm hoặc tăng giới hạn khóa tại openrouter.ai rồi thử lại.'
        : 'Script generation failed after submission. To protect pilot budget safety, this attempt remains counted. Please try again. / Tạo kịch bản thất bại sau khi gửi yêu cầu. Để đảm bảo an toàn ngân sách thử nghiệm, lượt này vẫn được tính.';
  return jsonPrivate(
    {
      code: failureCode,
      quotaRefunded: isConfirmedPreChargeRejection,
      error: errorMessage,
    },
    status,
  );
}
