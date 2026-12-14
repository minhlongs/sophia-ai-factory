/**
 * Visual provider routing + polling for video generation pipeline.
 * HeyGen/D-ID (BYOK) only — fail-closed, no operator-funded Wan fallback.
 *
 * @module forest/inngest/functions/video-generate-poll
 */

import { selectWithStrategy, NoProvidersAvailableError } from '@/forest/quota/routing-strategy';
import type { RoutingContext } from '@/seed/config/routing-strategies';
import { buildProviderPool } from '@/forest/quota/provider-pool';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import {
  emitProgress, writeStageCheckpoint,
  POLL_MAX_ATTEMPTS,
} from './video-generate-helpers';
import { pollHeyGenVideo, pollDidVideo, type RunStepFn } from './video-generate-visual';

/** Sleep function type: (label, ms) → Promise<void> */
type SleepFn = (label: string, ms: number) => Promise<void>;

const defaultRunStep: RunStepFn = (_label, fn) => fn();

/** Authorized spend grant required before any billable provider submission. */
export interface VisualSpendGrant {
  estimatedUpperBoundUsd: number;
  reservedCapUsd: number;
  expiresAt: number;
}

/** Parameters needed to execute the visual polling step. */
export interface VisualStepParams {
  userId: string;
  tenantId: string;
  missionId: string;
  prompt: string;
  routingStrategy: string;
  sleep: SleepFn;
  /** Durable step runner (Inngest step.run) so submit/poll stay top-level alongside step.sleep (F09). */
  runStep?: RunStepFn;
  /** Spend grant — required before any billable provider call. Fail closed if missing/invalid. */
  spendGrant?: VisualSpendGrant;
}

/** Result of visual generation: the video URL and which provider produced it. */
export interface VisualStepResult {
  finalVideoUrl: string;
  selectedVisualProvider: string;
  /** Wan 2.1 prediction ID — only set when Wan was the provider. Always undefined now (Wan fallback removed). */
  wanJobId?: string;
}

/** Thrown when the visual step must fail closed: missing BYOK, no spend grant, unsupported provider, or provider failure. */
export class VisualStepBlockedError extends Error {
  readonly code: string;
  constructor(provider: string | undefined, code: string, message?: string) {
    super(message ?? `[videoGenerate] Visual step blocked: ${code}`);
    this.name = 'VisualStepBlockedError';
    this.code = code;
  }
}

/** Providers capable of visual generation — anything else is rejected for capability compatibility. */
const VISUAL_PROVIDERS = new Set(['heygen', 'd-id']);

/** Validates that a spend grant is present and well-formed before any billable call. */
function requireValidSpendGrant(grant?: VisualSpendGrant): void {
  if (!grant) {
    throw new VisualStepBlockedError(
      undefined,
      'COST_AUTHORIZATION_REQUIRED',
      'No spend grant — visual step cannot proceed without cost authorization',
    );
  }
  if (!Number.isFinite(grant.estimatedUpperBoundUsd) || grant.estimatedUpperBoundUsd <= 0) {
    throw new VisualStepBlockedError(
      undefined,
      'INVALID_SPEND_GRANT',
      'Spend grant estimatedUpperBoundUsd must be a positive finite number',
    );
  }
  if (!Number.isFinite(grant.reservedCapUsd) || grant.reservedCapUsd <= 0) {
    throw new VisualStepBlockedError(
      undefined,
      'INVALID_SPEND_GRANT',
      'Spend grant reservedCapUsd must be a positive finite number',
    );
  }
  if (!Number.isFinite(grant.expiresAt) || grant.expiresAt <= Date.now()) {
    throw new VisualStepBlockedError(undefined, 'SPEND_GRANT_EXPIRED', 'Spend grant has expired');
  }
  if (grant.estimatedUpperBoundUsd > grant.reservedCapUsd) {
    throw new VisualStepBlockedError(
      undefined,
      'COST_LIMIT_EXCEEDED',
      'Spend grant estimated upper bound exceeds reserved cap',
    );
  }
}

/** Resolve and verify the user's BYOK key for a visual provider. Requires FOUND; fail closed otherwise. */
async function resolveVisualByokKey(userId: string, provider: string): Promise<string> {
  const lookup = await lookupUserApiKey(userId, provider as import('@/tree/byok/user-api-key-store').ByokProvider);
  if (lookup.status === 'FOUND' && lookup.key.trim()) {
    return lookup.key.trim();
  }
  if (provider === 'heygen' && lookup.status === 'NOT_CONFIGURED') {
    const legacy = await getHeyGenKey({ userId, fallbackToPlatform: false });
    if (legacy?.key?.trim()) {
      return legacy.key.trim();
    }
  }
  const code =
    lookup.status === 'NOT_CONFIGURED' ? 'BYOK_NOT_CONFIGURED' : `BYOK_${lookup.status}`;
  throw new VisualStepBlockedError(
    provider,
    code,
    `No usable BYOK key for ${provider}: ${lookup.status}`,
  );
}

function failNoProvidersAvailable(missionId: string, tenantId: string): never {
  void emitProgress(missionId, 'error', 0, 'Không có nhà cung cấp khả dụng / No providers available for visual');
  void writeStageCheckpoint(missionId, 'generate_visual', 'failed', tenantId, {}, 'no_providers_available');
  throw new VisualStepBlockedError(
    undefined,
    'NO_PROVIDERS_AVAILABLE',
    'No visual providers available for this user',
  );
}

function failUnsupportedProvider(missionId: string, tenantId: string, provider: string | undefined): never {
  void emitProgress(
    missionId,
    'error',
    0,
    `Nhà cung cấp không hỗ trợ tạo video / Provider not supported for visual: ${provider ?? 'none'}`,
  );
  void writeStageCheckpoint(missionId, 'generate_visual', 'failed', tenantId, {}, 'unsupported_provider');
  throw new VisualStepBlockedError(
    provider,
    'UNSUPPORTED_PROVIDER',
    `Provider ${provider ?? 'none'} is not a visual provider`,
  );
}

async function failClosedProviderError(
  missionId: string,
  tenantId: string,
  provider: string,
  code: string,
  err: unknown,
): Promise<never> {
  const msg = `Visual generation failed — ${provider}: ${err instanceof Error ? err.message : String(err)}`;
  await emitProgress(missionId, 'error', 0, `Lỗi tạo video / Video generation failed: ${msg}`);
  await writeStageCheckpoint(missionId, 'poll_video_ready', 'failed', tenantId, {}, code);
  throw new VisualStepBlockedError(provider, code, msg);
}

function failTimedOut(missionId: string, tenantId: string, provider: string | undefined): never {
  void emitProgress(
    missionId,
    'error',
    0,
    `Hết thời gian chờ / Video generation timed out after ${POLL_MAX_ATTEMPTS} polls`,
  );
  void writeStageCheckpoint(missionId, 'poll_video_ready', 'failed', tenantId, {}, 'timeout');
  throw new VisualStepBlockedError(
    provider,
    'TIMEOUT',
    'Visual generation failed — no provider returned a video URL',
  );
}

/** Run the selected visual provider; returns the final video URL, or throws VisualStepBlockedError on failure. */
async function pollSelectedProvider(
  provider: string,
  userId: string,
  prompt: string,
  missionId: string,
  tenantId: string,
  sleep: SleepFn,
  runStep: RunStepFn,
): Promise<string> {
  let finalVideoUrl: string | undefined;

  if (provider === 'heygen') {
    try {
      const result = await pollHeyGenVideo(userId, prompt, missionId, sleep, runStep);
      if (result.videoUrl) finalVideoUrl = result.videoUrl;
    } catch (err) {
      await failClosedProviderError(missionId, tenantId, 'heygen', 'HEYGEN_FAILED', err);
    }
  }

  if (!finalVideoUrl && provider === 'd-id') {
    try {
      const result = await pollDidVideo(userId, prompt, sleep, runStep);
      if (result.videoUrl) finalVideoUrl = result.videoUrl;
    } catch (err) {
      await failClosedProviderError(missionId, tenantId, 'd-id', 'DID_FAILED', err);
    }
  }

  if (!finalVideoUrl) {
    failTimedOut(missionId, tenantId, provider);
  }
  return finalVideoUrl;
}

/**
 * Select visual provider via routing strategy, poll until video ready.
 * Fail-closed: HeyGen/D-ID (BYOK) only. No Wan 2.1 operator-funded fallback.
 */
export async function executeVisualStep(params: VisualStepParams): Promise<VisualStepResult> {
  const { userId, tenantId, missionId, prompt, routingStrategy, sleep, runStep = defaultRunStep, spendGrant } = params;

  const selectedVisualProvider = await runStep('select-visual-provider', async () => {
    // Spend authorization gate: no billable provider invocation without a valid grant.
    requireValidSpendGrant(spendGrant);

    const visualContext: RoutingContext = { taskType: 'visual', estimatedInputTokens: prompt.length };
    const visualPool = await buildProviderPool(userId, visualContext);

    let chosen: string | undefined;
    if (visualPool.length > 0) {
      try {
        const decision = selectWithStrategy(visualPool, visualContext, routingStrategy);
        chosen = decision.provider;
      } catch (err) {
        if (err instanceof NoProvidersAvailableError) {
          failNoProvidersAvailable(missionId, tenantId);
        } else {
          throw err;
        }
      }
    } else {
      failNoProvidersAvailable(missionId, tenantId);
    }

    // Capability compatibility: only heygen and d-id are visual providers.
    if (!chosen || !VISUAL_PROVIDERS.has(chosen)) {
      failUnsupportedProvider(missionId, tenantId, chosen);
    }

    // Credential ownership: verify the requesting user's own BYOK key exists and is readable
    // before any provider call. Tenant isolation — lookup is scoped by this userId only.
    await resolveVisualByokKey(userId, chosen);
    return chosen;
  });

  const finalVideoUrl = await pollSelectedProvider(
    selectedVisualProvider,
    userId,
    prompt,
    missionId,
    tenantId,
    sleep,
    runStep,
  );

  return { finalVideoUrl, selectedVisualProvider, wanJobId: undefined };
}
