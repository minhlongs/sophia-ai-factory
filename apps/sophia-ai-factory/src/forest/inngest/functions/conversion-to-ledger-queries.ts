/**
 * Conversion-to-Ledger D1 Query Helpers
 *
 * Layer: forest/inngest/functions
 */

import { getD1 } from '@/seed/db/client'
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id'
import type { ConversionSourceTable } from '@/seed/inngest/events/commerce-payout-events'

export type { ConversionSourceTable }

export interface ConversionRow {
  id: string
  tenant_id: string
  gross_amount_usd: number
  commission_usd: number
  attributed_at: number
  status: string
  affiliate_id: string
  offer_id: string
  commission_pct: number | null
  campaign_id?: string | null
  video_id?: string | null
  event_type?: string | null
}

function parseUnixSeconds(ts: string | number | null | undefined): number {
  if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
    return ts > 1e12 ? Math.floor(ts / 1000) : Math.floor(ts)
  }
  if (typeof ts === 'string' && ts.trim().length > 0) {
    const parsed = Date.parse(ts)
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed / 1000)
    }
  }
  return Math.floor(Date.now() / 1000)
}

export function normalizeTrackingConversionStatus(rawStatus: unknown): string {
  const s = typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : ''
  if (s === 'pending') return 'pending'
  if (
    s === 'refunded' ||
    s === 'refund' ||
    s === 'reversed' ||
    s === 'chargeback' ||
    s === 'returned' ||
    s === 'clawback'
  ) {
    return 'refunded'
  }
  if (
    s === 'rejected' ||
    s === 'cancelled' ||
    s === 'canceled' ||
    s === 'declined' ||
    s === 'void' ||
    s === 'voided' ||
    s === 'failed'
  ) {
    return 'rejected'
  }
  if (s === '' || s === 'approved' || s === 'confirmed' || s === 'completed' || s === 'paid') {
    return 'approved'
  }
  return 'pending'
}

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return {}
  } catch {
    return {}
  }
}

function readPositiveNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v
  }
  return null
}

function readOptionalString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'string' && v.trim().length > 0) return v.trim()
  }
  return null
}

async function fetchFromConversionEvents(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  return db
    .prepare(
      `SELECT ce.id, ce.tenant_id, ce.gross_amount_usd, ce.commission_usd,
              ce.attributed_at, ce.status, ce.campaign_id, ce.video_id,
              COALESCE(al.user_id, ce.tenant_id) AS affiliate_id,
              COALESCE(ao.id, ce.link_id) AS offer_id,
              ao.commission_pct
       FROM conversion_events ce
       LEFT JOIN affiliate_links al ON al.id = ce.link_id
       LEFT JOIN affiliate_offers ao ON ao.id = al.offer_id
       WHERE ce.id = ? AND ce.tenant_id = ?`,
    )
    .bind(id, tenantId)
    .first<ConversionRow>()
}

async function resolveSourceCampaignByClickId(
  db: D1Database,
  clickId: string | null,
  tenantId: string,
): Promise<string | null> {
  if (!clickId) return null
  try {
    const row = await db
      .prepare(
        `SELECT tc.source_campaign_id
         FROM tracking_clicks tc
         JOIN tracking_links tl ON tl.id = tc.link_id
         WHERE tc.id = ? AND tl.tenant_id = ?
         LIMIT 1`,
      )
      .bind(clickId, tenantId)
      .first<{ source_campaign_id: string | null }>()
    return row?.source_campaign_id ?? null
  } catch {
    return null
  }
}

async function fetchFromWorkspaceExternalCommissions(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  const row = await db
    .prepare(
      `SELECT id, tenant_id, campaign_id, network, sub_id, status, event_type,
              gross_amount_cents, commission_cents, occurred_at
       FROM workspace_external_commissions
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
    )
    .bind(id, tenantId)
    .first<{
      id: string
      tenant_id: string
      campaign_id: string | null
      network: string
      sub_id: string | null
      status: string
      event_type?: string | null
      gross_amount_cents: number
      commission_cents: number
      occurred_at: number
    }>()

  if (!row) return null

  const normalizedStatus =
    row.status === 'paid_receipt'
      ? 'approved'
      : row.status === 'reversed'
        ? 'refunded'
        : row.status
  const { clickId } = parseCompositeSubId(row.sub_id)
  const sourceCampaignId = await resolveSourceCampaignByClickId(db, clickId, tenantId)

  return {
    id: row.id,
    tenant_id: row.tenant_id,
    gross_amount_usd: (row.gross_amount_cents ?? 0) / 100,
    commission_usd: (row.commission_cents ?? 0) / 100,
    attributed_at: parseUnixSeconds(row.occurred_at),
    status: normalizedStatus,
    affiliate_id: row.tenant_id,
    offer_id: row.sub_id || row.campaign_id || row.network,
    commission_pct: null,
    campaign_id: sourceCampaignId ?? row.campaign_id ?? null,
    video_id: null,
    event_type: row.event_type ?? null,
  }
}

async function fetchFromTrackingConversions(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  const row = await db
    .prepare(
      `SELECT tc.id, tc.link_id, tc.network, tc.amount_usd, tc.ts, tc.raw_payload,
              tl.tenant_id, tl.affiliate_id, tl.campaign_id
       FROM tracking_conversions tc
       JOIN tracking_links tl ON tl.id = tc.link_id
       WHERE tc.id = ? AND tl.tenant_id = ?
       LIMIT 1`,
    )
    .bind(id, tenantId)
    .first<{
      id: string
      link_id: string
      network: string | null
      amount_usd: number | null
      ts: string
      raw_payload: string | null
      tenant_id: string
      affiliate_id: string | null
      campaign_id: string | null
    }>()

  if (!row) return null

  const payload = parseJsonObject(row.raw_payload)
  const grossAmountUsd = typeof row.amount_usd === 'number' && Number.isFinite(row.amount_usd) ? row.amount_usd : 0
  const commissionFromPayload = readPositiveNumber(payload, [
    'commission_usd',
    'commission',
    'commission_amount',
  ])
  const commissionUsd = commissionFromPayload ?? grossAmountUsd
  const rawSubRef = readOptionalString(payload, ['sub_id', 'link_id', 'subUid', 'affiliate_sub_id'])
  const clickId =
    readOptionalString(payload, ['click_id', 'clickId']) ??
    parseCompositeSubId(rawSubRef).clickId
  const sourceCampaignId = await resolveSourceCampaignByClickId(db, clickId, tenantId)
  const campaignId =
    sourceCampaignId ??
    row.campaign_id ??
    readOptionalString(payload, ['campaign_id', 'campaignId'])
  const videoId = readOptionalString(payload, ['video_id', 'videoId'])

  return {
    id: row.id,
    tenant_id: row.tenant_id,
    gross_amount_usd: grossAmountUsd,
    commission_usd: commissionUsd,
    attributed_at: parseUnixSeconds(row.ts),
    status: normalizeTrackingConversionStatus(payload.status),
    affiliate_id: row.affiliate_id ?? row.tenant_id,
    offer_id: row.link_id,
    commission_pct: null,
    campaign_id: campaignId ?? null,
    video_id: videoId ?? null,
  }
}

async function fetchFromAffiliateConversions(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  const row = await db
    .prepare(
      `SELECT id, receipt, campaign_id, video_id, user_id, offer_id,
              event_type, gross_amount, commission_user, payout_status, created_at
       FROM affiliate_conversions
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
    )
    .bind(id, tenantId)
    .first<{
      id: string
      receipt: string
      campaign_id: string | null
      video_id: string | null
      user_id: string | null
      offer_id: string | null
      event_type: string
      gross_amount: number
      commission_user: number
      payout_status: string
      created_at: string | null
    }>()

  if (!row || !row.user_id) return null

  let status: string
  if (
    row.event_type === 'REFUND' ||
    row.event_type === 'CHARGEBACK' ||
    row.payout_status === 'reversed'
  ) {
    status = 'refunded'
  } else if (row.event_type === 'TEST' || row.payout_status === 'unattributed') {
    status = 'pending'
  } else {
    status = 'approved'
  }

  return {
    id: row.id,
    tenant_id: row.user_id,
    gross_amount_usd: Math.abs(row.gross_amount ?? 0),
    commission_usd: Math.abs(row.commission_user ?? 0),
    attributed_at: parseUnixSeconds(row.created_at),
    status,
    affiliate_id: row.user_id,
    offer_id: row.offer_id ?? row.receipt,
    commission_pct: null,
    campaign_id: row.campaign_id ?? null,
    video_id: row.video_id ?? null,
  }
}

export async function fetchConversionRowBySource(
  db: D1Database,
  sourceTable: ConversionSourceTable,
  id: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  switch (sourceTable) {
    case 'conversion_events':
      return fetchFromConversionEvents(db, id, tenantId)
    case 'workspace_external_commissions':
      return fetchFromWorkspaceExternalCommissions(db, id, tenantId)
    case 'tracking_conversions':
      return fetchFromTrackingConversions(db, id, tenantId)
    case 'affiliate_conversions':
      return fetchFromAffiliateConversions(db, id, tenantId)
  }
}

export async function fetchConversionRow(
  conversionEventId: string,
  tenantId: string,
): Promise<ConversionRow | null> {
  const db = await getD1()
  if (!db) throw new Error('D1 database binding not available')
  return fetchConversionRowBySource(db, 'conversion_events', conversionEventId, tenantId)
}

export async function fetchTenantTierForAffiliate(affiliateId: string): Promise<string> {
  const _db = await getD1()
  if (!_db) throw new Error('D1 database binding not available')
  const db = _db
  const row = await db
    .prepare(`SELECT tier FROM users WHERE id = ? LIMIT 1`)
    .bind(affiliateId)
    .first<{ tier: string }>()
  return row?.tier ?? 'BASIC'
}

/**
 * Reads the canonical namespaced tenant_settings schema (migration 0085):
 * one row per (tenant_id, namespace) with a JSON `value` payload.
 */
export async function fetchTenantVnPitEnabled(tenantId: string): Promise<boolean> {
  const _db = await getD1()
  if (!_db) throw new Error('D1 database binding not available')
  const db = _db
  const row = await db
    .prepare(
      `SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = 'vn_pit' LIMIT 1`,
    )
    .bind(tenantId)
    .first<{ value: string }>()
  if (!row?.value) return false
  try {
    const parsed = JSON.parse(row.value) as { enabled?: boolean }
    return parsed.enabled === true
  } catch {
    return false
  }
}

export async function hasApprovedRoiRecord(
  conversionEventId: string,
  workspaceId: string,
  dbOverride?: D1Database | null,
): Promise<boolean> {
  const db = dbOverride !== undefined ? dbOverride : await getD1()
  if (!db) return false
  const normalizeId = (prefix: 'conv' | 'renew') =>
    `roi_${`${prefix}_${conversionEventId}`
      .trim()
      .replace(/[^a-zA-Z0-9._:-]/g, '_')
      .slice(0, 120)}`
  const convRoiId = normalizeId('conv')
  const renewRoiId = normalizeId('renew')
  const row = await db
    .prepare(`SELECT 1 AS found FROM roi_records WHERE id IN (?, ?) AND workspace_id = ? LIMIT 1`)
    .bind(convRoiId, renewRoiId, workspaceId)
    .first<{ found: number }>()
  return Boolean(row)
}
