import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  readNonceFromKv,
  queryNonceFromDb,
} from '@/seed/auth/jwt-nonce-storage';
import type { NonceCheckResult } from './types';

function evaluateNonceRecord(
  nonce: string,
  used: unknown,
  expiresAt: unknown,
  source: 'KV cache' | 'DB',
): NonceCheckResult {
  if (used) {
    logger.warn(`[JWT Nonce] Replay attempt detected (${source})`, {
      nonce: nonce.slice(0, 8) + '...',
    });
    return { valid: false, reason: 'already-used' };
  }
  const now = Math.floor(Date.now() / 1000);
  if (typeof expiresAt === 'number' && expiresAt < now) {
    return { valid: false, reason: 'expired' };
  }
  return { valid: true };
}

async function checkNonceDirectFromDb(nonce: string): Promise<NonceCheckResult> {
  const db = createServerClient();
  const { data, error } = await db
    .from('jwt_nonces')
    .select('used_at, expires_at')
    .eq('nonce', nonce)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error('[JWT Nonce] Database error', toError(error));
    return { valid: false, reason: 'invalid' };
  }
  if (!data) return { valid: true };

  const dbRow = data as { used_at: unknown; expires_at: unknown };
  return evaluateNonceRecord(nonce, dbRow.used_at, dbRow.expires_at, 'DB');
}

/**
 * Check if JWT nonce has been used (replay attack prevention)
 *
 * Priority:
 * 1. KV cache (fast path)
 * 2. Database query (fallback)
 *
 * @param nonce - JWT jti claim
 * @returns true if nonce is valid (not used), false if replay detected
 */
export async function checkJwtNonce(nonce: string): Promise<NonceCheckResult> {
  if (!nonce || nonce.length < 8) {
    return { valid: false, reason: 'invalid' };
  }

  const cached = await readNonceFromKv(nonce);
  if (cached !== null) {
    return evaluateNonceRecord(nonce, cached.used, cached.expiresAt, 'KV cache');
  }

  try {
    const row = await queryNonceFromDb(nonce);
    if (row === null) {
      return await checkNonceDirectFromDb(nonce);
    }
    return evaluateNonceRecord(nonce, row.used_at, row.expires_at, 'DB');
  } catch (error) {
    logger.error('[JWT Nonce] Error checking nonce', toError(error));
    return { valid: false, reason: 'invalid' };
  }
}
