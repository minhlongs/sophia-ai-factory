/**
 * License context and dunning state fetchers for Enriched JWT
 * @module auth/enriched-jwt-billing
 */

import { createServerClient } from '@/seed/db/client'
import { logger } from '@/seed/utils/logger-utility'
import { toError } from '@/seed/utils/to-error'
import type { LicenseContext } from '@/seed/auth/enriched-jwt-types'

function extractAgencyIdFromMetadata(metadata: unknown): string | undefined {
  if (!metadata) return undefined
  if (typeof metadata === 'string') {
    try {
      const parsed = JSON.parse(metadata) as Record<string, unknown>
      return typeof parsed?.agency_id === 'string' && parsed.agency_id.length > 0
        ? parsed.agency_id
        : undefined
    } catch {
      return undefined
    }
  }
  if (typeof metadata === 'object') {
    const obj = metadata as Record<string, unknown>
    return typeof obj.agency_id === 'string' && obj.agency_id.length > 0
      ? obj.agency_id
      : undefined
  }
  return undefined
}

export async function getLicenseContext(licenseNonce: string): Promise<LicenseContext | null> {
  try {
    const db = createServerClient()
    const { data, error } = await db
      .from('raas_licenses')
      .select('tier, metadata, expires_at, created_at')
      .eq('nonce', licenseNonce)
      .single()
    if (error || !data) {
      logger.error('[Enriched JWT] Failed to fetch license', toError(error))
      return null
    }
    const row = data as {
      tier: string
      metadata?: unknown
      agency_id?: string | null
      expires_at: number | null
      created_at: number
    }
    const agencyId = extractAgencyIdFromMetadata(row.metadata) ?? (row.agency_id || undefined)
    return {
      tier: row.tier,
      agencyId,
      expiresAt: row.expires_at ? row.expires_at * 1000 : undefined,
      createdAt: row.created_at,
    }
  } catch (error) {
    logger.error('[Enriched JWT] Error fetching license context', toError(error))
    return null
  }
}

export async function fetchDunningState(
  licenseNonce: string,
): Promise<'ok' | 'grace_period' | 'suspended' | 'delinquent'> {
  try {
    const db = createServerClient()
    const { data } = await db
      .from('dunning_settings')
      .select('dunning_state')
      .eq('license_nonce', licenseNonce)
      .single()
    const rawState = (data as { dunning_state?: string | null } | null)?.dunning_state
    if (rawState === 'current' || rawState === 'ok') return 'ok'
    if (rawState === 'grace_period' || rawState === 'suspended' || rawState === 'delinquent') {
      return rawState
    }
    return 'grace_period'
  } catch (error) {
    logger.warn('[Enriched JWT] Failed to fetch dunning state', toError(error))
    return 'grace_period'
  }
}

