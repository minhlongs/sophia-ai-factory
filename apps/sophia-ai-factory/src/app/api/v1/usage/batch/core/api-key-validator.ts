import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { ApiKeyRecord } from '@/tree/usage-metering/types';
import type { D1Response } from '@/seed/db/types';
import { ApiKeyAuthResult } from './types';

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Validate API key and return associated user info
 */
export async function validateApiKey(apiKey: string | null): Promise<ApiKeyAuthResult> {
  const trimmedKey = apiKey?.trim();
  if (!trimmedKey) {
    return { valid: false, error: 'Missing API key' };
  }

  try {
    const db = createServerClient();
    const keyHash = await sha256Hex(trimmedKey);

    // Look up hashed API key in raas_api_keys table
    const { data: apiKeyRecord, error } = (await db
      .from('raas_api_keys')
      .select('user_id, license_nonce, is_active, tier')
      .eq('key_hash', keyHash)
      .single()) as unknown as D1Response<ApiKeyRecord>;

    if (error || !apiKeyRecord) {
      return { valid: false, error: 'Invalid API key' };
    }

    const activeFlag = apiKeyRecord.is_active as boolean | number | null | undefined;
    if (activeFlag !== true && activeFlag !== 1) {
      return { valid: false, error: 'API key has been deactivated' };
    }

    return {
      valid: true,
      userId: apiKeyRecord.user_id,
      licenseNonce: apiKeyRecord.license_nonce,
      tier: apiKeyRecord.tier || 'BASIC',
    };
  } catch (error) {
    logger.error(
      '[Batch Ingest API] Error validating API key',
      error instanceof Error ? error : new Error(String(error)),
    );
    return { valid: false, error: 'Failed to validate API key' };
  }
}
