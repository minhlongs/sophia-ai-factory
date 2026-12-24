/**
 * Provider pool builder — resolves which AI providers a user can actually use.
 *
 * Forest layer. A provider enters the pool only when the user has a usable
 * key: their own BYOK key (encrypted at rest) or the platform fallback env
 * var. The pool is enriched with cost, quota, and usage data so every
 * strategy (priority / cost-optimized / least-used) stays a pure sort over
 * the same candidates.
 *
 * Quota is read-only here (no slot reservation) — the Inngest caller owns
 * the hard quota gate via reserveVideoSlot.
 */

import type { ProviderId } from '@/seed/ai/provider-interface';
import {
  PROVIDER_COST_PER_UNIT,
  PROVIDER_DEFAULT_MODEL,
  PROVIDER_ENV_FALLBACK,
  PROVIDER_PRIORITY,
  type ProviderCandidate,
  type RoutingContext,
  type VideoProvider,
  type VideoTaskType,
} from '@/seed/config/routing-strategies';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { checkVideoQuota } from '@/tree/quota/video-quota';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import { isByokEnabled } from '@/tree/byok/resolve-user-api-key';
import { getSharedRegistry } from '@/forest/ai/provider-factory';
import { getCircuitState } from '@/seed/utils/circuit-breaker';

/** Cost used for providers not priced for a task — the cost strategy never picks them. */
const UNSERVED_TASK_COST = 1_000_000;

/** Estimated USD cost per unit of work for a provider on a task. */
export function getProviderCost(provider: VideoProvider, taskType: VideoTaskType): number {
  return PROVIDER_COST_PER_UNIT[provider][taskType] ?? UNSERVED_TASK_COST;
}

/**
 * Estimated USD cost of running the task on a provider. Scripting is
 * token-proportional (cost is per 1K tokens); the other tasks use a fixed
 * unit estimate because no per-job unit count is known at routing time.
 */
export function estimateTaskCost(
  provider: VideoProvider,
  taskType: VideoTaskType,
  estimatedInputTokens?: number,
): number {
  const costPerUnit = getProviderCost(provider, taskType);
  if (taskType === 'scripting') {
    return (costPerUnit / 1000) * (estimatedInputTokens ?? 1000);
  }
  return costPerUnit;
}

/** Map video provider IDs to registry ProviderIds for health lookup. */
const PROVIDER_HEALTH_MAP: Record<VideoProvider, ProviderId | undefined> = {
  openrouter: 'openrouter',
  elevenlabs: 'elevenlabs',
  'd-id': undefined,
  heygen: undefined,
};

const CIRCUIT_HEALTH_SCORE: Record<'closed' | 'half-open' | 'open', number> = {
  closed: 1.0,
  'half-open': 0.5,
  open: 0.1,
};

async function resolveProviderCredentials(
  userId: string,
  provider: VideoProvider,
): Promise<{ resolvedKey: string; hasUserKey: boolean } | null> {
  const envKey = process.env[PROVIDER_ENV_FALLBACK[provider]] ?? null;
  if (!isByokEnabled()) {
    return envKey ? { resolvedKey: envKey, hasUserKey: false } : null;
  }

  // A store or decryption failure means this provider's credential state is
  // unknown, so omit only that candidate instead of aborting the pool. An
  // absent key is the only status that may resolve to the platform env var.
  const keyLookup = await lookupUserApiKey(userId, provider);
  if (keyLookup.status === 'FOUND' && keyLookup.key.trim()) {
    return { resolvedKey: keyLookup.key.trim(), hasUserKey: true };
  }
  if (provider === 'heygen' && keyLookup.status === 'NOT_CONFIGURED') {
    try {
      const legacy = await getHeyGenKey({ userId, fallbackToPlatform: false });
      const legacyKey = legacy?.key?.trim();
      if (legacyKey) {
        return { resolvedKey: legacyKey, hasUserKey: true };
      }
    } catch {
      // Fail closed on legacy store lookup error — never fall through to platform env key
      return null;
    }
  }
  if (keyLookup.status === 'NOT_CONFIGURED' && envKey) {
    return { resolvedKey: envKey, hasUserKey: false };
  }
  return null;
}

async function resolveProviderHealthScore(
  provider: VideoProvider,
  registry: ReturnType<typeof getSharedRegistry>,
): Promise<number> {
  // HeyGen uses KV-backed circuit breaker: closed=1.0, half-open=0.5, open=0.1
  if (provider === 'heygen') {
    const circuitStatus = await getCircuitState();
    return CIRCUIT_HEALTH_SCORE[circuitStatus.state] ?? 1;
  }

  const registryProviderId = PROVIDER_HEALTH_MAP[provider];
  const health = registryProviderId ? registry.getHealth(registryProviderId) : undefined;
  if (!health) return 1;
  // Healthy = 1.0, in cooldown = 0.5, unhealthy = 0.1
  if (health.healthy) return 1;
  return health.inCooldown ? 0.5 : 0.1;
}

/**
 * Build the candidate pool for a user and task. Only providers the user has
 * a usable key for (BYOK or platform fallback) are considered.
 */
export async function buildProviderPool(
  userId: string,
  context: RoutingContext,
): Promise<ProviderCandidate[]> {
  const tier = await resolveUserTier(userId);
  const quota = await checkVideoQuota(userId, tier);
  const candidates: ProviderCandidate[] = [];
  const registry = getSharedRegistry();

  for (const provider of PROVIDER_PRIORITY[context.taskType]) {
    const credentials = await resolveProviderCredentials(userId, provider);
    if (!credentials) continue;

    const healthScore = await resolveProviderHealthScore(provider, registry);

    candidates.push({
      provider,
      model: PROVIDER_DEFAULT_MODEL[provider],
      hasUserKey: credentials.hasUserKey,
      costPerUnit: getProviderCost(provider, context.taskType),
      healthScore,
      quotaRemaining: Math.max(0, quota.limit - quota.used),
      usageCount: quota.used,
      estimatedCost: estimateTaskCost(provider, context.taskType, context.estimatedInputTokens),
    });
  }

  return candidates;
}
