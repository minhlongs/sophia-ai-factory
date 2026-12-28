/**
 * Request validation schemas and mutation helpers for /api/user/byok.
 */

import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  setUserApiKey,
  clearUserApiKey,
  type ByokProvider,
} from '@/tree/byok/user-api-key-store'
import { track } from '@/tree/signals/track'
import { D1Events } from '@/tree/signals/d1-event-types'
import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import {
  validateProviderKey,
  sanitizeCredential,
  type ValidatorProvider,
} from '@/tree/byok/key-format-validators'
import { probeProviderApiKey } from '@/tree/byok/provider-probe'
import { buildReceiptPayload } from '@/tree/byok/receipt-payload-builder'

export const PROVIDERS = [
  'openrouter',
  'anthropic',
  'elevenlabs',
  'd-id',
  'heygen',
  'muapi',
  'apollo',
  'hunter',
  'fal-ai',
  'wavespeed',
  'replicate',
  's3_storage',
  'social_relay',
  'youtube_oauth',
  'tiktok_oauth',
  'instagram_oauth',
  'inngest',
  'screenshotone',
  'urlbox',
  'shotstack',
  'creatomate',
  'firecrawl',
  'scrapecreators',
  'monid',
] as const

const JSON_CONFIG_PROVIDERS = new Set<string>([
  's3_storage',
  'social_relay',
  'youtube_oauth',
  'tiktok_oauth',
  'instagram_oauth',
])

export const PostSchema = z
  .object({
    provider: z.enum(PROVIDERS),
    key: z.preprocess(
      (val) => (typeof val === 'string' ? val.trim() : val),
      z.string().min(10).max(2000),
    ),
    validateLive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const candidate = JSON_CONFIG_PROVIDERS.has(data.provider) ? data.key : sanitizeCredential(data.key)
    const validation = validateProviderKey(data.provider as ValidatorProvider, candidate)
    if (!validation.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['key'],
        message: `Invalid ${data.provider} key format`,
      })
    }
  })

export const DeleteSchema = z.object({
  provider: z.enum(PROVIDERS),
})

export async function upsertVerifiedByokKey(
  userId: string,
  provider: (typeof PROVIDERS)[number],
  key: string,
  validateLive?: boolean,
): Promise<NextResponse> {
  const validation = validateProviderKey(provider as ValidatorProvider, key)
  if (!validation.ok) {
    return NextResponse.json({ error: `Invalid ${provider} key format` }, { status: 400 })
  }
  const finalKey =
    validation.autoEncoded ??
    (provider === 'fal-ai' || JSON_CONFIG_PROVIDERS.has(provider)
      ? key.trim()
      : sanitizeCredential(key))

  let maskedKey: string | undefined
  if (validateLive) {
    const probe = await probeProviderApiKey(provider, finalKey)
    maskedKey = probe.maskedKey
    if (!probe.valid) {
      // A refused key still reports its capabilities and budget, so the customer
      // learns what the key can spend before they retry with a different one.
      const { payload: receipt } = await buildReceiptPayload({
        userId,
        provider,
        maskedKey: probe.maskedKey,
        nowUnix: Math.floor(Date.now() / 1000),
      })
      return NextResponse.json(
        {
          error: probe.message,
          error_vi: probe.message_vi,
          provider,
          status: probe.status,
          receipt,
        },
        { status: 422 },
      )
    }
  }

  try {
    await setUserApiKey(userId, provider as ByokProvider, finalKey)
  } catch (err) {
    logger.warn('[byok-admin] setUserApiKey failed', {
      userId,
      provider,
      error: getErrorMessage(err),
    })
    return NextResponse.json({ error: 'Failed to store key' }, { status: 500 })
  }

  track(D1Events.BYOK_KEY_SET, userId, { provider })
  const receipt = await buildReceiptPayload({
    userId,
    provider,
    maskedKey: maskedKey ?? '',
    nowUnix: Math.floor(Date.now() / 1000),
  })
  return NextResponse.json({ ok: true, receipt: receipt.payload })
}

export async function removeUserByokKey(
  userId: string,
  provider: (typeof PROVIDERS)[number],
): Promise<NextResponse> {
  try {
    await clearUserApiKey(userId, provider as ByokProvider)
  } catch (err) {
    logger.warn('[byok-admin] clearUserApiKey failed', {
      userId,
      provider,
      error: getErrorMessage(err),
    })
    return NextResponse.json({ error: 'Failed to clear key' }, { status: 500 })
  }

  track(D1Events.BYOK_KEY_CLEARED, userId, { provider })
  return NextResponse.json({ ok: true })
}
