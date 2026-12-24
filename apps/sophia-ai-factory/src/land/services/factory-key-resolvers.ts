/**
 * Credential resolution helpers for ServiceFactory (BYOK + env fallback).
 * @module land/services/factory-key-resolvers
 */

import { MissingCredentialsError } from './errors';
import { logger } from '@/seed/utils/logger-utility';
import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';

export const isProd = process.env.NODE_ENV === 'production';
export const isExplicitMock = process.env.NEXT_PUBLIC_MOCK_AI_SERVICES === 'true';

/**
 * Per-service credential gate (sync, for env-only path).
 */
export function requireKey(name: string): boolean {
  if (isExplicitMock) return false;
  const value = process.env[name]?.trim();
  if (value) return true;
  if (isProd) throw new MissingCredentialsError(name);
  logger.warn(`[ServiceFactory] ${name} not set — falling back to mock service (dev/staging only)`);
  return false;
}

/**
 * Async credential gate for ByokProvider-registered providers (openrouter, elevenlabs, etc.).
 * Customer-scoped calls (userId provided) strictly require a readable BYOK key and
 * fail closed with BYOK_REQUIRED — never falling back to operator env credentials.
 * Internal calls without userId retain the env credential path.
 */
export async function resolveKey(
  envName: string,
  provider: Parameters<typeof resolveUserApiKey>[1],
  userId?: string,
): Promise<string | null> {
  if (isExplicitMock) return null;
  if (!userId) {
    const envKey = process.env[envName]?.trim() || undefined;
    if (envKey) return envKey;
    if (isProd) throw new MissingCredentialsError(envName);
    logger.warn(`[ServiceFactory] ${envName} not set — falling back to mock service (dev/staging only)`);
    return null;
  }

  const lookup = await lookupUserApiKey(userId, provider);
  if (lookup.status === 'FOUND') {
    const trimmed = lookup.key.trim();
    if (trimmed) return trimmed;
  }

  logger.warn(`[ServiceFactory] BYOK_REQUIRED: ${provider} key missing or unreadable for user`, {
    status: lookup.status,
  });
  throw new MissingCredentialsError(`BYOK_REQUIRED:${provider}`);
}

function enforceKeyPresence(
  envName: string,
  key: string | null,
  fallbackMessage: string,
): string | null {
  if (key) return key;
  if (isProd) throw new MissingCredentialsError(envName);
  logger.warn(fallbackMessage);
  return null;
}

async function resolveByokGatedKey(
  envName: string,
  provider: 'heygen' | 'replicate',
  userId?: string,
): Promise<string | null> {
  if (isExplicitMock) return null;
  if (!userId) {
    const envKey = process.env[envName]?.trim() || null;
    return enforceKeyPresence(
      envName,
      envKey,
      `[ServiceFactory] ${envName} not set — falling back to mock service (dev/staging only)`,
    );
  }

  const lookup = await lookupUserApiKey(userId, provider);
  if (lookup.status === 'FOUND') {
    const trimmed = lookup.key.trim();
    if (trimmed) return trimmed;
  }

  logger.warn(`[ServiceFactory] BYOK_REQUIRED: ${provider} key missing or unreadable for user`, {
    status: lookup.status,
  });
  throw new MissingCredentialsError(`BYOK_REQUIRED:${provider}`);
}

/**
 * Async credential gate for 'heygen'.
 */
export async function resolveHeygenKey(userId?: string): Promise<string | null> {
  return resolveByokGatedKey('HEYGEN_API_KEY', 'heygen', userId);
}

/**
 * Async credential gate for 'replicate'.
 */
export async function resolveReplicateKey(userId?: string): Promise<string | null> {
  return resolveByokGatedKey('REPLICATE_API_TOKEN', 'replicate', userId);
}
