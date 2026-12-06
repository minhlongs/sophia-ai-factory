/**
 * User API Key Store — Delete & List Queries (Phase 4G-BYOK).
 *
 * Co-located helper module for `user-api-key-store.ts`.
 */

import { getD1 } from '@/seed/db/client'
import { verifyWorkspaceAccess } from '@/seed/auth/workspace'
import { TenantAccessDeniedError } from '@/tree/credentials/user-credentials-repo'
import type { ByokProvider } from '@/tree/byok/user-api-key-store'

function isInvalidTenantId(tenantId: string | null): boolean {
  const normalized = tenantId?.trim().toLowerCase()
  return !normalized || normalized === 'all' || normalized === '*'
}

/**
 * Remove a stored key. Idempotent — no-op on missing row.
 * Throws on missing D1 (surfaces to admin UI).
 * When tenantId is provided (including empty/null), verifies tenant membership fail-closed.
 */
export async function clearUserApiKey(
  userId: string,
  provider: ByokProvider,
  tenantId?: string | null,
): Promise<void> {
  if (!userId || !userId.trim() || !provider) throw new Error('BYOK_CLEAR_INVALID_ARGS')

  if (tenantId !== undefined) {
    if (isInvalidTenantId(tenantId)) {
      throw new TenantAccessDeniedError(userId, tenantId)
    }
    const trimmed = (tenantId as string).trim()
    const hasAccess = await verifyWorkspaceAccess(trimmed, userId)
    if (!hasAccess) {
      throw new TenantAccessDeniedError(userId, tenantId)
    }
  }

  const d1 = await getD1()
  if (!d1) throw new Error('BYOK_D1_UNAVAILABLE')

  await d1
    .prepare(`DELETE FROM user_api_keys WHERE user_id = ? AND provider = ?`)
    .bind(userId, provider)
    .run()
}

/**
 * List providers for which a user has stored a key. Returns empty array
 * on failure. When tenantId is provided (including empty/null), verifies
 * tenant membership fail-closed before querying D1.
 */
export async function listUserApiKeyProviders(
  userId: string,
  tenantId?: string | null,
): Promise<ByokProvider[]> {
  if (!userId || !userId.trim()) return []

  if (tenantId !== undefined) {
    if (isInvalidTenantId(tenantId)) {
      return []
    }
    try {
      const trimmed = (tenantId as string).trim()
      const hasAccess = await verifyWorkspaceAccess(trimmed, userId)
      if (!hasAccess) {
        return []
      }
    } catch {
      return []
    }
  }

  let d1
  try {
    d1 = await getD1()
  } catch {
    return []
  }
  if (!d1) return []

  try {
    const { results } = await d1
      .prepare(
        `SELECT provider FROM user_api_keys WHERE user_id = ? ORDER BY provider ASC`,
      )
      .bind(userId)
      .all<{ provider: string }>()

    return (results ?? []).map((r) => r.provider as ByokProvider)
  } catch {
    return []
  }
}
