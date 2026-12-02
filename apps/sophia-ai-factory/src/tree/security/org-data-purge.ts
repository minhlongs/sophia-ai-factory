/**
 * SEC-09: Organization Data Purge Service (`org/data.purge`)
 *
 * Hard-deletes tenant BYOK encrypted credentials, social OAuth tokens,
 * and R2 media objects under `orgs/{orgId}/` within the 24h offboarding SLA.
 *
 * Layer: tree (domain reusable logic)
 * @module tree/security/org-data-purge
 */

import { failure, type Result } from '@/seed/types/result';
import { logger } from '@/seed/utils/logger-utility';

export interface PurgeD1BindingLike {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
    };
  };
}

export interface PurgeR2BucketLike {
  list(options: { prefix: string; cursor?: string }): Promise<{
    objects: Array<{ key: string }>;
    truncated?: boolean;
    cursor?: string;
  }>;
  delete(keys: string | string[]): Promise<void>;
}

export interface OrgDataPurgeInput {
  readonly orgId: string;
  readonly requestedByUserId: string;
  readonly d1: PurgeD1BindingLike;
  readonly r2Bucket?: PurgeR2BucketLike | null;
}

export interface OrgDataPurgeReceipt {
  readonly orgId: string;
  readonly r2PrefixPurged: string;
  readonly byokKeysDeleted: number;
  readonly oauthTokensDeleted: number;
  readonly r2ObjectsDeleted: number;
  readonly purgedAtIso: string;
}

/**
 * Executes a deterministic tenant data purge across D1 credential tables and R2 media prefix.
 */
export async function purgeOrganizationData(
  input: OrgDataPurgeInput,
): Promise<Result<OrgDataPurgeReceipt, { code: string; message: string }>> {
  const orgId = input.orgId?.trim();
  if (!orgId || orgId.includes('/') || orgId.includes('..')) {
    return failure({
      code: 'INVALID_ORG_ID',
      message: 'A valid non-empty organization ID is required for data purge',
    });
  }

  logger.warn('org/data.purge blocked: fail-closed due to unsupported D1 org-credential schema', {
    orgId,
    requestedByUserId: input.requestedByUserId,
  });

  return failure({
    code: 'ORG_PURGE_SCHEMA_UNSUPPORTED',
    message:
      'Organization data purge is disabled: production D1 schema lacks org-scoped credential columns (user_api_keys.tenant_id) and social_connections table. Failing closed to prevent partial purge.',
  });
}
