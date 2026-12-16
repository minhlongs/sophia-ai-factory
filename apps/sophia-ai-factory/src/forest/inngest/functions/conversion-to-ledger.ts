/**
 * Conversion-to-Ledger Inngest Function
 *
 * Listens for `conversion.created` events emitted by affiliate webhooks.
 * Calculates commission (with optional VN PIT 5% withholding) and inserts a
 * pending commission_ledger row. Idempotent via UNIQUE(conversion_event_id).
 *
 * @module inngest/functions/conversion-to-ledger
 */

import { getD1 } from '@/seed/db/client'
import { inngest } from '@/seed/inngest/client'
import { calculateCommission } from '@/land/affiliates/commission-calculator'
import { insertPendingLedger } from '@/land/payouts/commission-ledger'
import { toCents } from '@/land/payouts/commission-cents'
import { writeConversionRevenueEvent } from '@/land/analytics/tiktok-revenue-ingestion'
import {
  detectSelfReferral,
  evaluateCommissionEscrowEligibility,
} from '@/tree/affiliate/fraud/affiliate-escrow-guard'
import { recordROI } from '@/tree/roi/tracker'
import { logger } from '@/seed/utils/logger-utility'
import {
  fetchConversionRow,
  fetchConversionRowBySource,
  fetchTenantTierForAffiliate,
  fetchTenantVnPitEnabled,
  hasApprovedRoiRecord,
  type ConversionRow,
  type ConversionSourceTable,
} from './conversion-to-ledger-queries'

export {
  fetchConversionRow,
  fetchConversionRowBySource,
  fetchTenantTierForAffiliate,
  fetchTenantVnPitEnabled,
  type ConversionRow,
  type ConversionSourceTable,
} from './conversion-to-ledger-queries'

const CLAWBACK_WINDOW_DAYS = 14
const SECONDS_PER_DAY = 86400
const VN_PIT_RATE = 0.05

function resolveRoiEntity(conversion: ConversionRow): {
  entityType: 'campaign' | 'asset'
  entityId: string
} {
  const campaignId = conversion.campaign_id?.trim()
  if (campaignId) {
    return { entityType: 'campaign', entityId: campaignId }
  }
  const videoId = conversion.video_id?.trim()
  if (videoId) {
    return { entityType: 'asset', entityId: videoId }
  }
  return { entityType: 'asset', entityId: conversion.offer_id }
}

function resolveClawbackUsd(conversion: ConversionRow): number {
  if (Number.isFinite(conversion.commission_usd) && conversion.commission_usd > 0) {
    return conversion.commission_usd
  }
  if (Number.isFinite(conversion.gross_amount_usd) && conversion.gross_amount_usd > 0) {
    const pct =
      typeof conversion.commission_pct === 'number' &&
      Number.isFinite(conversion.commission_pct) &&
      conversion.commission_pct > 0
        ? conversion.commission_pct
        : 0.3
    return conversion.gross_amount_usd * pct
  }
  return 0
}

const VALID_SOURCE_TABLES = new Set<ConversionSourceTable>([
  'conversion_events',
  'workspace_external_commissions',
  'tracking_conversions',
  'affiliate_conversions',
])

function resolveSourceTable(raw: unknown): ConversionSourceTable {
  if (typeof raw === 'string' && VALID_SOURCE_TABLES.has(raw as ConversionSourceTable)) {
    return raw as ConversionSourceTable
  }
  return 'conversion_events'
}

export const conversionToLedger = inngest.createFunction(
  {
    id: 'conversion-to-ledger',
    name: 'Conversion → Commission Ledger',
  },
  { event: 'conversion.created' },
  async ({ event, step }) => {
    const { conversionEventId, tenantId } = event.data
    const rawEventData = event.data as Record<string, unknown>
    const sourceTable = resolveSourceTable(rawEventData.sourceTable)

    const conversion = await step.run('fetch-conversion', async () => {
      if (sourceTable === 'conversion_events') {
        return fetchConversionRow(conversionEventId, tenantId)
      }
      const db = await getD1()
      if (!db) throw new Error('D1 database binding not available')
      return fetchConversionRowBySource(db, sourceTable, conversionEventId, tenantId)
    })

    if (!conversion) {
      return { skipped: true, reason: 'Conversion event not found' }
    }

    const payoutSource =
      rawEventData.payoutSource === 'sophia_saas_referral'
        ? ('sophia_saas_referral' as const)
        : ('external_network' as const)
    const isSophiaSaasReferral = payoutSource === 'sophia_saas_referral'

    if (conversion.status === 'rejected' || conversion.status === 'refunded') {
      const clawbackCents = toCents(resolveClawbackUsd(conversion))
      let roiClawbackRecorded = false
      if (clawbackCents > 0) {
        roiClawbackRecorded = await step.run('record-roi-clawback', async () => {
          try {
            if (sourceTable === 'conversion_events') {
              const priorApproved = await hasApprovedRoiRecord(
                conversionEventId,
                conversion.tenant_id,
              )
              if (!priorApproved) {
                return false
              }
            }
            const target = resolveRoiEntity(conversion)
            await recordROI({
              workspaceId: conversion.tenant_id,
              entityType: target.entityType,
              entityId: target.entityId,
              revenueCents: 0,
              costCents: 0,
              clawbackCents,
              recordedAt: conversion.attributed_at * 1000,
              idempotencyKey: `refund_${conversionEventId}`,
            })
            return true
          } catch (err) {
            logger.warn('[conversion-to-ledger] ROI clawback write failed', {
              conversionEventId,
              status: conversion.status,
              error: err instanceof Error ? err.message : String(err),
            })
            return false
          }
        })
      }
      return {
        skipped: true,
        reason:
          conversion.status === 'refunded'
            ? 'Conversion refunded'
            : 'Conversion already rejected',
        roiClawbackRecorded,
      }
    }

    const isPending = conversion.status === 'pending'
    if (isPending && !isSophiaSaasReferral) {
      logger.info('[conversion-to-ledger] External conversion pending approval; skipped ROI & performance writes', {
        conversionEventId,
        tenantId: conversion.tenant_id,
        sourceTable,
      })
      return { skipped: true, reason: 'Conversion pending approval' }
    }

    const readStr = (key: string): string | undefined =>
      typeof rawEventData[key] === 'string' && (rawEventData[key] as string).trim().length > 0
        ? (rawEventData[key] as string)
        : undefined
    const buyerUserId = readStr('buyerUserId') ?? ''
    const selfRefCheck = detectSelfReferral({
      affiliateUserId: conversion.affiliate_id,
      buyerUserId,
      affiliateEmail: readStr('affiliateEmail'),
      buyerEmail: readStr('buyerEmail'),
      affiliateIpHash: readStr('affiliateIpHash'),
      buyerIpHash: readStr('buyerIpHash'),
      affiliatePaymentWallet: readStr('affiliatePaymentWallet'),
      buyerPaymentWallet: readStr('buyerPaymentWallet'),
    })
    if (selfRefCheck.isSelfReferral) {
      logger.warn('[conversion-to-ledger] Self-referral blocked by SEC-07 guard', {
        conversionEventId,
        affiliateId: conversion.affiliate_id,
        reason: selfRefCheck.reason,
      })
      return { skipped: true, reason: selfRefCheck.reason ?? 'SELF_REFERRAL_BLOCKED' }
    }

    const escrowCheck = evaluateCommissionEscrowEligibility({
      conversionTimestampMs: conversion.attributed_at * 1000,
    })

    const tenantTier = await step.run('fetch-tenant-tier', async () =>
      fetchTenantTierForAffiliate(conversion.affiliate_id),
    )

    const vnPitEnabled = await step.run('fetch-tenant-vn-pit', async () =>
      fetchTenantVnPitEnabled(tenantId),
    )

    const { commissionUsd, commissionPct } = await step.run('calculate-commission', async () => {
      if (
        !isSophiaSaasReferral &&
        Number.isFinite(conversion.commission_usd) &&
        conversion.commission_usd > 0 &&
        (conversion.commission_pct === null || conversion.gross_amount_usd <= 0)
      ) {
        const pct =
          conversion.gross_amount_usd > 0
            ? Math.min(conversion.commission_usd / conversion.gross_amount_usd, 1)
            : 1
        return { commissionUsd: conversion.commission_usd, commissionPct: pct }
      }
      return calculateCommission({
        grossAmountUsd: conversion.gross_amount_usd,
        offerCommissionPct: conversion.commission_pct ?? 0.3,
        tenantTier,
      })
    })

    // Compute VN PIT withholding in cents (floor to avoid over-withholding)
    const commissionCents = toCents(commissionUsd)
    const withheldCents = vnPitEnabled ? Math.floor(commissionCents * VN_PIT_RATE) : 0

    const escrowReleaseSec = Math.floor(escrowCheck.releaseAtTimestampMs / 1000)
    const payableAt =
      rawEventData.enforceSec07EscrowHold === true
        ? escrowReleaseSec
        : conversion.attributed_at + CLAWBACK_WINDOW_DAYS * SECONDS_PER_DAY
    const ledgerId = `ldg_${conversionEventId}`

    if (isSophiaSaasReferral) {
      await step.run('insert-ledger', async () => {
        await insertPendingLedger({
          id: ledgerId,
          tenant_id: conversion.tenant_id,
          affiliate_id: conversion.affiliate_id,
          conversion_event_id: conversionEventId,
          offer_id: conversion.offer_id,
          gross_amount_usd: conversion.gross_amount_usd,
          commission_pct: commissionPct,
          commission_usd: commissionUsd,
          payable_at: payableAt,
          withheld_cents: withheldCents,
          payout_source: 'sophia_saas_referral',
        })
      })
    } else {
      logger.info('[conversion-to-ledger] External affiliate conversion settled creator-direct; skipped commission_ledger', {
        conversionEventId,
        tenantId: conversion.tenant_id,
        offerId: conversion.offer_id,
      })
    }

    if (isPending) {
      return {
        ledgerId: isSophiaSaasReferral ? ledgerId : null,
        ledgerSkipped: !isSophiaSaasReferral,
        settlementModel: 'sophia_saas_referral' as const,
        commissionUsd,
        commissionPct,
        withheldCents,
        payableAt,
        escrowStatus: escrowCheck.status,
        roiRecorded: false,
        revenueWritten: 0,
      }
    }

    const roiRecorded = await step.run('record-roi-revenue', async () => {
      try {
        const target = resolveRoiEntity(conversion)
        await recordROI({
          workspaceId: conversion.tenant_id,
          entityType: target.entityType,
          entityId: target.entityId,
          revenueCents: toCents(commissionUsd),
          costCents: 0,
          recordedAt: conversion.attributed_at * 1000,
          idempotencyKey: `conv_${conversionEventId}`,
        })
        return true
      } catch (err) {
        logger.warn('[conversion-to-ledger] ROI revenue write failed', {
          conversionEventId,
          error: err instanceof Error ? err.message : String(err),
        })
        return false
      }
    })

    // Bridge to performance_events so affiliate revenue shows in the
    // creative economy dashboard. Never fails the handler — dashboard
    // visibility is best-effort, the ledger row above is the source of truth.
    const revenueWritten = await step.run('write-performance-event', async () => {
      try {
        const result = await writeConversionRevenueEvent({
          conversionEventId,
          tenantId,
          affiliateId: conversion.affiliate_id,
          grossAmountUsd: conversion.gross_amount_usd,
          commissionUsd,
          attributedAt: conversion.attributed_at,
          offerId: conversion.offer_id,
        })
        return result.written
      } catch (err) {
        logger.warn('[conversion-to-ledger] performance event write failed', {
          conversionEventId,
          error: err instanceof Error ? err.message : String(err),
        })
        return 0
      }
    })

    return {
      ledgerId: isSophiaSaasReferral ? ledgerId : null,
      ledgerSkipped: !isSophiaSaasReferral,
      settlementModel: isSophiaSaasReferral ? ('sophia_saas_referral' as const) : ('creator_direct' as const),
      commissionUsd,
      commissionPct,
      withheldCents,
      payableAt,
      escrowStatus: escrowCheck.status,
      roiRecorded,
      revenueWritten,
    }
  },
)
