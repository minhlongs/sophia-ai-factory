/**
 * Credential Vault Service
 *
 * Handles transient decryption and provisioning of customer-owned keys.
 * Strict interface to prevent keys from leaking into persistent stores.
 *
 * Layer: tree/credentials/vault
 * @module tree/credentials/vault
 */

import { ProviderConfig } from '@/seed/config/providers/registry';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace';
import { getUserCredential } from '@/tree/credentials/user-credentials-repo';

export interface CredentialVault {
  getDecryptedKey(tenantId: string, providerId: string): Promise<string | null>;
}

/**
 * Retrieves a decrypted credential for a tenant/provider pair.
 * Verifies tenant membership before any data access — fail-closed on unknown tenant.
 * Never exposes platform/env keys as a fallback for user-owned BYOK credentials.
 */
export const getSafeKey = async (
  tenantId: string,
  provider: ProviderConfig,
  userId?: string | null,
): Promise<string> => {
  if (!tenantId) {
    throw new Error('Tenant ID is required for credential access');
  }

  // Fail closed: reject unknown/missing tenant before any credential lookup
  const hasAccess = userId ? await verifyWorkspaceAccess(tenantId, userId) : false;
  if (!hasAccess) {
    throw new Error(`Tenant access denied for ${tenantId}`);
  }

  const key = await getUserCredential(userId ?? tenantId, provider.id as import("@/tree/credentials/user-credentials-helpers").ProviderType, tenantId);
  if (!key) {
    throw new Error(`Credential missing for ${provider.name}. Please configure in Setup Wizard.`);
  }
  return key;
};
