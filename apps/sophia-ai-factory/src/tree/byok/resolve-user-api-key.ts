/**
 * BYOK resolver — Phase 4G-BYOK (fail-closed).
 *
 * Thin indirection for callers that resolve user-owned BYOK keys.
 * Never falls back to operator/env keys — returns null when no user key
 * is available, so callers must degrade gracefully rather than silently
 * using a platform-funded credential.
 *
 * Gated by `BYOK_ENABLED=1`. When off, always returns null — the table
 * is inert and the store is never queried.
 *
 * Contract:
 *   - BYOK off              → null
 *   - BYOK on, user has key → user's decrypted key
 *   - BYOK on, user missing → null
 *   - BYOK on, no user      → null
 *   - store/decrypt failure → null (fail closed)
 */

import {
  lookupUserApiKey,
  type ByokProvider,
} from '@/tree/byok/user-api-key-store'
import { registerApiKeyResolver } from '@/seed/ai/script-generator'

export function isByokEnabled(): boolean {
  return process.env.BYOK_ENABLED === '1'
}

export async function resolveUserApiKey(
  userId:    string | null | undefined,
  provider:  ByokProvider,
  tenantId?: string | null,
): Promise<string | null> {
  if (!isByokEnabled())          return null
  if (!userId || !userId.trim()) return null

  const result = tenantId !== undefined
    ? await lookupUserApiKey(userId, provider, tenantId)
    : await lookupUserApiKey(userId, provider)
  return result.status === 'FOUND' ? result.key : null
}

export type { ByokProvider } from './user-api-key-store'
registerApiKeyResolver(resolveUserApiKey as never)
