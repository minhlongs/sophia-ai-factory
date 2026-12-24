/**
 * @module seed/ai/registry/provider-definitions
 * Fallback chains and default provider configurations.
 * Layer rule: seed only — no imports from tree/, forest/, or land/.
 */

import type { ProviderId } from '../provider-interface';
import { isCertificationBlocking, getCertification } from '@/seed/ai/provider-certification';
import { logger } from '@/seed/utils/logger-utility';
import type { RegistryEntry, HealthyProviderRecord } from './types';

export const DEFAULT_FALLBACK_ORDER: ProviderId[] = ['openrouter', 'anthropic', 'elevenlabs'];

function appendCertifiedProvider(
  chain: HealthyProviderRecord[],
  entries: Map<ProviderId, RegistryEntry>,
  id: ProviderId,
  label: string,
): void {
  const entry = entries.get(id);
  if (!entry) return;
  const health = entry.health.getHealth();
  if (!health.healthy) return;

  if (isCertificationBlocking(id)) {
    logger.warn(`[ProviderRegistry] ${label} blocked by certification — excluded from chain`, undefined, {
      providerId: id,
      certState: getCertification(id).state,
    });
    return;
  }

  chain.push({ id, provider: entry.provider, health });
}

/**
 * Resolves a healthy, certified fallback chain starting with the preferred provider.
 */
export function buildFallbackChain(
  entries: Map<ProviderId, RegistryEntry>,
  fallbackOrder: ProviderId[],
  preferred: ProviderId,
  alternates: ProviderId[] = [],
): HealthyProviderRecord[] {
  const chain: HealthyProviderRecord[] = [];

  // 1. Preferred provider first (if registered, healthy, and certified).
  appendCertifiedProvider(chain, entries, preferred, 'Preferred provider');

  // 2. Global fallback order (skip preferred — already handled).
  for (const id of fallbackOrder) {
    if (id !== preferred) {
      appendCertifiedProvider(chain, entries, id, 'Provider');
    }
  }

  // 3. Tenant-specific alternates (not in fallback order).
  for (const id of alternates) {
    if (!fallbackOrder.includes(id)) {
      appendCertifiedProvider(chain, entries, id, 'Alternate provider');
    }
  }

  return chain;
}
