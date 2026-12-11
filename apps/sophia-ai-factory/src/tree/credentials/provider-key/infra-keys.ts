/**
 * Infrastructure, Audio, and Utility Provider Key Lookups
 *
 * Layer: tree/credentials/provider-key
 */

import { ByokKeyRotatedError, getUserCredential } from '@/tree/credentials/user-credentials-repo'
import type { GetKeyOptions, ProviderKeyResult } from './types'

/**
 * Resolve Resend API key.
 * Default: fallbackToPlatform = true (transactional emails always work).
 */
export async function getResendKey(
  opts: GetKeyOptions = {},
): Promise<ProviderKeyResult | null> {
  const { userId, fallbackToPlatform = true } = opts

  if (userId) {
    try {
      const userKey = await getUserCredential(userId, 'resend')
      if (userKey) return { key: userKey, source: 'user' }
    } catch (err) {
      if (err instanceof ByokKeyRotatedError) return null
      throw err
    }
  }

  if (fallbackToPlatform) {
    const envKey = process.env.RESEND_API_KEY
    if (envKey) return { key: envKey, source: 'platform' }
  }
  return null
}

/**
 * Resolve NOWPayments API key.
 * Default: fallbackToPlatform = true (single payment provider for MVP).
 */
export async function getNowPaymentsKey(
  opts: GetKeyOptions = {},
): Promise<ProviderKeyResult | null> {
  const { userId, fallbackToPlatform = true } = opts

  if (userId) {
    try {
      const userKey = await getUserCredential(userId, 'nowpayments')
      if (userKey) return { key: userKey, source: 'user' }
    } catch (err) {
      if (err instanceof ByokKeyRotatedError) return null
      throw err
    }
  }

  if (fallbackToPlatform) {
    const envKey = process.env.NOWPAYMENTS_API_KEY
    if (envKey) return { key: envKey, source: 'platform' }
  }
  return null
}

/**
 * Resolve AssemblyAI API key.
 * Default: fallbackToPlatform = false (BYOK-required - customer must provide own key).
 */
export async function getAssemblyAIKey(
  opts: GetKeyOptions = {},
): Promise<ProviderKeyResult | null> {
  const { userId, fallbackToPlatform = false } = opts

  if (userId) {
    try {
      const userKey = await getUserCredential(userId, 'assemblyai')
      if (userKey) return { key: userKey, source: 'user' }
    } catch (err) {
      if (err instanceof ByokKeyRotatedError) return null
      throw err
    }
  }

  if (fallbackToPlatform) {
    const envKey = process.env.ASSEMBLYAI_API_KEY
    if (envKey) return { key: envKey, source: 'platform' }
  }
  return null
}

/**
 * Resolve OpenAI API key for thumbnail generation (gpt-image-1).
 *
 * Resolution order:
 * 1. User stored 'openai' credential (BYOK - preferred)
 * 2. User stored 'openrouter' credential (can proxy OpenAI image gen)
 * 3. Platform env OPENAI_API_KEY (only if fallbackToPlatform = true)
 *
 * Default: fallbackToPlatform = false (customer fulfillment must use own key).
 */
async function tryGetUserThumbnailCredential(
  userId: string,
  provider: 'openai' | 'openrouter',
): Promise<ProviderKeyResult | null> {
  try {
    const key = await getUserCredential(userId, provider)
    return key ? { key, source: 'user' } : null
  } catch (err) {
    if (!(err instanceof ByokKeyRotatedError)) {
      throw err
    }
    return null
  }
}

export async function getThumbnailKey(
  opts: GetKeyOptions = {},
): Promise<ProviderKeyResult | null> {
  const { userId, fallbackToPlatform = false } = opts

  if (userId) {
    const openaiKey = await tryGetUserThumbnailCredential(userId, 'openai')
    if (openaiKey) return openaiKey
    const openrouterKey = await tryGetUserThumbnailCredential(userId, 'openrouter')
    if (openrouterKey) return openrouterKey
  }

  if (fallbackToPlatform && process.env.OPENAI_API_KEY) {
    return { key: process.env.OPENAI_API_KEY, source: 'platform' }
  }
  return null
}
