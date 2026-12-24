/** Documented MuAPI video payloads and server-only, fail-closed spending gate. */
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { D1Database } from '@cloudflare/workers-types';
import type { MediaGenerationRequest, MuApiFunding } from './muapi-media-types';

/** Supplied by trusted server policy code, NEVER populated from an HTTP body.
 * Must reserve an authoritative upper-bound quote against an atomic spending cap
 * for this exact request/tenant/key before returning. No production issuer exists yet.
 */
export type MuApiSpendAuthorizer = (
  request: Readonly<MediaGenerationRequest>,
  funding: Readonly<MuApiFunding>,
) => Promise<{ estimatedUpperBoundUsd: number; reservedCapUsd: number; expiresAt: number } | null>;

/** Configuration for {@link createMuApiSpendAuthorizer}. */
export interface SpendAuthorizerConfig {
  /** Unique idempotency identity for this grant request. Reusing the same key
   * across retries prevents double reservation via ON CONFLICT DO NOTHING. */
  readonly idempotencyKey: string;
  /** Grant TTL in milliseconds (default: 15 minutes). */
  readonly ttlMs?: number;
  /** Optional D1 database binding for testing. */
  readonly d1?: D1Database;
  /** Resolves an authoritative USD upper-bound quote for the request.
   * For MuAPI models this is {@link estimateMuApiCost} (provider's documented
   * /estimate-cost contract). Must not be a client-supplied or static rate-card
   * price unless explicitly labeled as unconfirmed. */
  readonly resolvePrice: (request: Readonly<MediaGenerationRequest>) => Promise<number | undefined>;
}

/**
 * Creates a trusted MuApiSpendAuthorizer that issues spend grants bound to an
 * exact userId, tenantId, jobId, provider, model, and generation parameters.
 *
 * The issuer:
 *  - Resolves an authoritative USD upper-bound quote via `resolvePrice`.
 *    Fails closed (returns null) if the quote cannot be established.
 *  - Reserves an atomic spending cap in D1 using idempotency-key uniqueness
 *    (ON CONFLICT DO NOTHING), so concurrent calls for the same idempotency
 *    key cannot double-reserve.
 *  - Binds the grant to userId, tenantId, jobId, provider, model, params,
 *    currency (USD), maxCostUsd (reserved cap), expiresAt, and idempotencyKey.
 *  - Returns null if pricing cannot be established, the cap cannot be reserved,
 *    or D1 is unavailable — never authorizes spend without a defensible maximum.
 */
export function createMuApiSpendAuthorizer(
  userId: string,
  tenantId: string,
  jobId: string,
  provider: string,
  config: SpendAuthorizerConfig,
): MuApiSpendAuthorizer {
  const ttlMs = config.ttlMs ?? 15 * 60 * 1000;
  const now = () => Date.now();

  return async function authorize(
    request: Readonly<MediaGenerationRequest>,
    _funding: Readonly<MuApiFunding>,
  ): Promise<{ estimatedUpperBoundUsd: number; reservedCapUsd: number; expiresAt: number } | null> {
    const expiresAt = now() + ttlMs;

    // 1. Resolve authoritative USD upper-bound quote. Fails closed if the
    // provider cannot support a defensible maximum cost bound.
    const estimatedCostUsd = await config.resolvePrice(request);
    if (estimatedCostUsd === undefined || !Number.isFinite(estimatedCostUsd) || estimatedCostUsd <= 0) {
      logger.warn('[SpendAuthorizer] Could not establish authoritative upper-bound cost — failing closed', {
        userId, tenantId, jobId, provider, model: request.model, type: request.type,
      });
      return null;
    }

    // 2. Round up to whole cents for D1 storage.
    const estimatedUpperBoundUsdCents = Math.ceil(estimatedCostUsd * 100);
    const reservedCapUsdCents = estimatedUpperBoundUsdCents;

    // 3. Atomically reserve the spending cap in D1.
    // ON CONFLICT(idempotency_key) DO NOTHING prevents replay/double reservation.
    const d1 = config.d1 ?? await getD1();
    if (!d1) {
      logger.error('[SpendAuthorizer] D1 unavailable — cannot reserve spend cap', { userId, tenantId, jobId });
      return null;
    }

    const paramsJson = JSON.stringify(request);
    try {
      const res = await d1
        .prepare(
          `INSERT INTO spend_grants (
            idempotency_key, user_id, tenant_id, job_id, provider, model, params,
            currency, estimated_upper_bound_usd_cents, reserved_cap_usd_cents,
            consumed_usd_cents, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, 0, ?)
          ON CONFLICT(idempotency_key) DO NOTHING`,
        )
        .bind(
          config.idempotencyKey,
          userId,
          tenantId,
          jobId,
          provider,
          request.model,
          paramsJson,
          estimatedUpperBoundUsdCents,
          reservedCapUsdCents,
          Math.floor(expiresAt / 1000),
        )
        .run();

      // D1 returns meta.changes === 1 when inserted, 0 when conflict.
      const changes = res.meta?.changes ?? 0;
      if (changes !== 1) {
        logger.warn('[SpendAuthorizer] Idempotency conflict — grant already exists for key', {
          userId, tenantId, jobId, idempotencyKey: config.idempotencyKey,
        });
        return null;
      }
    } catch (err) {
      logger.error('[SpendAuthorizer] Failed to reserve spend cap', {
        userId, tenantId, jobId, error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }

    return {
      estimatedUpperBoundUsd: estimatedUpperBoundUsdCents / 100,
      reservedCapUsd: reservedCapUsdCents / 100,
      expiresAt,
    };
  };
}

export function buildVideoSubmission(request: MediaGenerationRequest): {
  endpoint: string; body: Record<string, unknown>;
} | null {
  if (request.type !== 'video' || !request.prompt?.trim() || request.prompt.length > 5000) return null;
  // Image-to-video requires a separate documented endpoint, not an image_url on T2V.
  if (request.imageUrl || request.negativePrompt || request.style) return null;
  const aspect = request.aspectRatio ?? '16:9';
  const body: Record<string, unknown> = { prompt: request.prompt, aspect_ratio: aspect };
  switch (request.model) {
    case 'kling-3.0': {
      const duration = request.duration ?? 5;
      if (!['1:1', '16:9', '9:16'].includes(aspect) || !Number.isInteger(duration) || duration < 3 || duration > 15) return null;
      return { endpoint: 'kling-v3.0-standard-text-to-video', body: { ...body, duration, generate_audio: true } };
    }
    case 'seedance-2.0': {
      const duration = request.duration ?? 5;
      if (request.prompt.length > 4000 || !['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspect)
        || !Number.isInteger(duration) || duration < 4 || duration > 15) return null;
      return { endpoint: 'seedance-2-text-to-video', body: { ...body, duration, resolution: '720p', high_bitrate: false } };
    }
    case 'veo3':
      if (!['16:9', '9:16'].includes(aspect) || request.duration !== undefined) return null;
      return { endpoint: 'veo3-text-to-video', body };
    case 'seedance': {
      const duration = request.duration ?? 5;
      if (!['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'].includes(aspect)
        || !Number.isInteger(duration) || duration < 3 || duration > 12) return null;
      return { endpoint: 'seedance-pro-t2v', body: { ...body, duration, resolution: '480p' } };
    }
    case 'kling': {
      const duration = request.duration ?? 5;
      if (!['1:1', '16:9', '9:16'].includes(aspect) || ![5, 10].includes(duration)) return null;
      return { endpoint: 'kling-v2.1-master-t2v', body: { ...body, duration } };
    }
    default: return null;
  }
}

export async function checkMuApiSpend(
  request: MediaGenerationRequest, funding: MuApiFunding, authorize?: MuApiSpendAuthorizer,
): Promise<'COST_AUTHORIZATION_REQUIRED' | 'COST_LIMIT_EXCEEDED' | null> {
  // Neither BYOK ownership, account balance, MCU quota nor a client price is a spend grant.
  if (!authorize) return 'COST_AUTHORIZATION_REQUIRED';
  try {
    const grant = await authorize(request, funding);
    if (!grant || !Number.isFinite(grant.estimatedUpperBoundUsd) || grant.estimatedUpperBoundUsd <= 0
      || !Number.isFinite(grant.reservedCapUsd) || grant.reservedCapUsd <= 0
      || !Number.isFinite(grant.expiresAt) || grant.expiresAt <= Date.now()) return 'COST_AUTHORIZATION_REQUIRED';
    return grant.estimatedUpperBoundUsd > grant.reservedCapUsd ? 'COST_LIMIT_EXCEEDED' : null;
  } catch {
    return 'COST_AUTHORIZATION_REQUIRED';
  }
}
