/**
 * Shared delegation core for legacy ecommerce affiliate webhooks
 * (AccessTrade, Amazon Associates, Awin, TikTok Shop).
 *
 * Replaces four copy-pasted singleton implementations and the tenant-less
 * `webhooks/affiliate/[network]` processor path with one tenant-scoped flow
 * that preserves each endpoint's provider contract exactly:
 *
 *   - same signature headers and HMAC algorithm per endpoint (no format change)
 *   - same payload field mapping per network (no silent re-mapping)
 *   - same durable receipt table (conversion_events)
 *
 * What changes (mandated tenant-safety fixes):
 *   - the signing secret comes from the resolved workspace's stored credential,
 *     never from a global env secret;
 *   - unknown tenant/link fails closed (422 + migration guidance) instead of
 *     recording under a global tenant or link 'unknown';
 *   - storage/config failures return 503 (retry) instead of a false 200 ack.
 *   - permanent garbage (unparseable body, missing transaction id) is captured
 *     to the dead-letter queue and then acked 200 + skipped code, so providers
 *     do not retry-storm a payload that can never succeed.
 *
 * Layer: land/postback (Business Workflow)
 * @module land/postback/legacy-ecommerce-handler
 */

import { getD1 } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
import {
  verifyAffiliateHmac,
  type HmacAlgorithm,
} from '@/tree/affiliate/hmac-verifier';
import {
  resolveLegacyTenantSecret,
  LEGACY_MIGRATION_GUIDANCE,
} from './legacy-tenant-resolver';
import { enqueuePostbackDlq } from './postback-dead-letter';
import {
  serializeDlqHeaders,
  serializeDlqEndpoint,
  serializeDlqSourceIp,
  serializeDlqBody,
} from './postback-dlq-evidence';
import {
  recordLegacyEcommerceConversion,
  type LegacyConversionStatus,
  type LegacyRecordResult,
} from './legacy-ecommerce-recorder';

/** Minimal request surface (keeps this module free of Next.js types). */
export interface LegacyPostbackRequest {
  text(): Promise<string>;
  url: string;
  headers: {
    get(name: string): string | null;
  };
}

export interface LegacyEcommerceContract {
  /** Canonical slug, also the receipt namespace. */
  slug: 'accesstrade' | 'amazon' | 'awin' | 'tiktok_shop';
  /** Credential-store network value. */
  dbNetwork: string;
  /** Signature header names in legacy lookup order — unchanged per endpoint. */
  sigHeaders: string[];
  algorithm: HmacAlgorithm;
  logTag: string;
  /** Transaction-id fields, first non-empty wins (String-coerced). */
  txnIdFields: string[];
  /** Sub-id/link-candidate fields for tenant attribution. */
  subIdFields: string[];
  /** Click-id passthrough field (AccessTrade) or null. */
  clickIdField: string | null;
  grossField: string;
  commissionField: string;
  /**
   * Payload status value meaning 'approved'; anything else records 'pending'.
   * null pins every receipt to 'pending' (TikTok Shop legacy behavior).
   */
  approvedStatus: string | null;
  /** Legacy skipped code when the transaction id is absent. */
  missingTxnSkipCode: string;
}

export type LegacyEcommerceOutcome =
  | { status: 200; body: Record<string, unknown> }
  | { status: 400 | 401 | 422 | 503; body: Record<string, unknown> };

function firstNonEmpty(payload: Record<string, unknown>, fields: string[]): string {
  for (const f of fields) {
    const v = payload[f];
    if (typeof v === 'string' && v.trim().length > 0) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return '';
}

function extractExplicitTenantId(
  request: LegacyPostbackRequest,
  body: Record<string, unknown>,
): string | null {
  const url = new URL(request.url);
  const raw = body.tenant_id ?? body.tenantId ?? url.searchParams.get('tenant_id');
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

function extractSignature(request: LegacyPostbackRequest, sigHeaders: string[]): string {
  for (const h of sigHeaders) {
    const val = request.headers.get(h);
    if (val) return val;
  }
  return '';
}

const REFUNDED_STATUSES = new Set([
  'refunded',
  'refund',
  'chargeback',
  'reversed',
  'returned',
  'clawback',
]);

const REJECTED_STATUSES = new Set([
  'rejected',
  'cancelled',
  'canceled',
  'declined',
  'void',
  'voided',
  'failed',
]);

/**
 * Map raw provider status into the 4-state conversion lifecycle.
 * Preserves per-network approvedStatus semantics without collapsing
 * rejected/refunded into pending.
 */
export function resolveLegacyConversionStatus(
  payloadStatus: unknown,
  approvedStatus: string | null,
): LegacyConversionStatus {
  const normalized = typeof payloadStatus === 'string' ? payloadStatus.trim().toLowerCase() : '';
  if (REFUNDED_STATUSES.has(normalized)) return 'refunded';
  if (REJECTED_STATUSES.has(normalized)) return 'rejected';
  if (approvedStatus !== null && normalized === approvedStatus.toLowerCase()) {
    return 'approved';
  }
  return 'pending';
}

function asNumber(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/**
 * Capture sanitized DLQ evidence. Callers pass `tenantHint: null` whenever the
 * tenant has not yet been bound by a passing signature check — before that
 * point any hint is attacker-chosen and storing it would let a caller plant
 * attribution in someone else's queue.
 */
async function captureDlqEvidence(
  request: LegacyPostbackRequest,
  contract: LegacyEcommerceContract,
  rawBody: string,
  failureReason: string,
  tenantHint: string | null,
): Promise<void> {
  await enqueuePostbackDlq({
    network: contract.slug,
    endpoint: serializeDlqEndpoint(request.url),
    sourceIp: serializeDlqSourceIp(request.headers.get('cf-connecting-ip')),
    headersJson: await serializeDlqHeaders(request.headers, contract.sigHeaders),
    rawBody: serializeDlqBody(rawBody),
    failureReason,
    tenantHint,
  });
}

function captureUnattributed(
  request: LegacyPostbackRequest,
  contract: LegacyEcommerceContract,
  rawBody: string,
  failureReason: string,
): Promise<void> {
  return captureDlqEvidence(request, contract, rawBody, failureReason, null);
}

async function parseSignedPostbackEnvelope(
  request: LegacyPostbackRequest,
  contract: LegacyEcommerceContract,
): Promise<
  | { ok: true; rawBody: string; signature: string; payload: Record<string, unknown>; providerTxnId: string }
  | { ok: false; outcome: LegacyEcommerceOutcome }
> {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return { ok: false, outcome: { status: 400, body: { error: 'Failed to read request body' } } };
  }

  const signature = extractSignature(request, contract.sigHeaders);
  if (!signature) {
    return { ok: false, outcome: { status: 401, body: { error: 'Missing signature header' } } };
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    // Permanent garbage: ack so the provider does not retry-storm a body that
    // can never parse. The evidence is captured first so the payload is not
    // silently lost.
    await captureUnattributed(request, contract, rawBody, 'parse_error');
    return { ok: false, outcome: { status: 200, body: { ok: true, skipped: 'parse_error' } } };
  }

  const providerTxnId = firstNonEmpty(payload, contract.txnIdFields);
  if (!providerTxnId) {
    // Same reasoning: permanently unprocessable, so capture and ack. The
    // tenant hint is still unverified at this point and must not be trusted.
    await captureUnattributed(request, contract, rawBody, contract.missingTxnSkipCode);
    return { ok: false, outcome: { status: 200, body: { ok: true, skipped: contract.missingTxnSkipCode } } };
  }

  return { ok: true, rawBody, signature, payload, providerTxnId };
}

function buildTenantResolutionFailureOutcome(
  error: 'tenant_unresolvable' | string,
): LegacyEcommerceOutcome {
  if (error === 'tenant_unresolvable') {
    return {
      status: 422,
      body: {
        ok: false,
        error: 'tenant_unresolvable',
        guidance: LEGACY_MIGRATION_GUIDANCE,
      },
    };
  }
  return {
    status: 503,
    body: {
      ok: false,
      error: 'secret_not_configured',
      guidance: LEGACY_MIGRATION_GUIDANCE,
    },
  };
}

async function emitTikTokRevenueSideEffectIfNeeded(args: {
  contract: LegacyEcommerceContract;
  tag: string;
  providerTxnId: string;
  tenantId: string;
  linkId: string;
  grossAmount: number;
  commission: number;
  nowSec: number;
}): Promise<void> {
  if (args.contract.slug !== 'tiktok_shop') return;
  // Preserve the legacy TikTok revenue-ingestion side effect (non-fatal).
  try {
    const { writeConversionRevenueEvent } = await import(
      '@/land/analytics/tiktok-revenue-ingestion'
    );
    await writeConversionRevenueEvent({
      conversionEventId: args.providerTxnId,
      tenantId: args.tenantId,
      affiliateId: args.tenantId,
      grossAmountUsd: args.grossAmount,
      commissionUsd: args.commission,
      attributedAt: args.nowSec,
      offerId: args.linkId,
    });
  } catch (revErr) {
    logger.warn(`[${args.tag}] Conversion revenue write error (non-fatal)`, {
      error: revErr instanceof Error ? revErr.message : String(revErr),
    });
  }
}

function extractConversionFields(
  payload: Record<string, unknown>,
  contract: LegacyEcommerceContract,
  resolvedCampaignId: string | null | undefined,
): {
  grossAmount: number;
  commission: number;
  status: LegacyConversionStatus;
  clickId: string | null;
  videoId: string | null;
  campaignId: string | null;
  nowSec: number;
} {
  const clickId =
    contract.clickIdField !== null && typeof payload[contract.clickIdField] === 'string'
      ? (payload[contract.clickIdField] as string)
      : null;
  const rawVideoId = firstNonEmpty(payload, ['video_id', 'videoId']);
  const rawCampaignId =
    firstNonEmpty(payload, ['campaign_id', 'campaignId']) || resolvedCampaignId || '';
  return {
    grossAmount: asNumber(payload[contract.grossField]),
    commission: asNumber(payload[contract.commissionField]),
    status: resolveLegacyConversionStatus(payload.status, contract.approvedStatus),
    clickId,
    videoId: rawVideoId ? rawVideoId.slice(0, 128) : null,
    campaignId: rawCampaignId ? rawCampaignId.slice(0, 128) : null,
    nowSec: Math.floor(Date.now() / 1000),
  };
}

async function emitLegacyConversionEvent(args: {
  tag: string;
  conversionEventId: string;
  tenantId: string;
  status: LegacyConversionStatus;
}): Promise<void> {
  try {
    await inngest.send({
      name: 'conversion.created',
      data: {
        conversionEventId: args.conversionEventId,
        tenantId: args.tenantId,
        sourceTable: 'conversion_events',
        status: args.status,
      },
    });
  } catch (emitErr) {
    logger.warn(`[${args.tag}] Inngest conversion.created emit failed (non-fatal)`, {
      conversionEventId: args.conversionEventId,
      error: emitErr instanceof Error ? emitErr.message : String(emitErr),
    });
  }
}

/**
 * Execute the tenant-scoped legacy ecommerce flow. Pure result — the route
 * adapter renders the HTTP response.
 */
export async function processLegacyEcommercePostback(
  request: LegacyPostbackRequest,
  contract: LegacyEcommerceContract,
): Promise<LegacyEcommerceOutcome> {
  const tag = contract.logTag;

  const envelope = await parseSignedPostbackEnvelope(request, contract);
  if (!envelope.ok) return envelope.outcome;
  const { rawBody, signature, payload, providerTxnId } = envelope;

  const db = await getD1();
  if (!db) {
    logger.warn(`[${tag}] D1 unavailable`);
    return { status: 503, body: { ok: false, error: 'db_unavailable' } };
  }

  const subIdCandidates = contract.subIdFields.map((f) => {
    const v = payload[f];
    return typeof v === 'string' ? v : null;
  });
  const resolution = await resolveLegacyTenantSecret({
    db,
    dbNetwork: contract.dbNetwork,
    subIdCandidates,
    explicitTenantId: extractExplicitTenantId(request, payload),
  });
  if (!resolution.ok) {
    // Nothing here is verified yet: resolution failed and no signature check
    // has run, so any tenant hint is attacker-chosen.
    await captureUnattributed(request, contract, rawBody, resolution.error);
    return buildTenantResolutionFailureOutcome(resolution.error);
  }

  const valid = await verifyAffiliateHmac(rawBody, signature, resolution.secret, contract.algorithm);
  if (!valid) {
    logger.warn(`[${tag}] invalid signature`);
    return { status: 401, body: { error: 'Invalid signature' } };
  }

  if (!resolution.linkId) {
    // Verified tenant but no attributable link: recording would create an
    // orphan row no dashboard can attribute. Capture to DLQ and fail closed.
    await captureDlqEvidence(request, contract, rawBody, 'link_unattributed', resolution.tenantId);
    return {
      status: 422,
      body: {
        ok: false,
        error: 'link_unattributed',
        tenantId: resolution.tenantId,
        guidance: LEGACY_MIGRATION_GUIDANCE,
      },
    };
  }

  const { grossAmount, commission, status, clickId, videoId, campaignId, nowSec } =
    extractConversionFields(payload, contract, resolution.campaignId);

  let recorded: LegacyRecordResult;
  try {
    recorded = await recordLegacyEcommerceConversion(db, {
      tenantId: resolution.tenantId,
      linkId: resolution.linkId,
      clickId,
      videoId,
      campaignId,
      network: contract.slug,
      providerTxnId,
      grossAmountUsd: grossAmount,
      commissionUsd: commission,
      status,
      attributedAtSec: nowSec,
    });
    if ((recorded.duplicate && !recorded.statusChanged) || !recorded.conversionEventId) {
      return { status: 200, body: { ok: true, skipped: 'duplicate' } };
    }
  } catch (err) {
    logger.warn(`[${tag}] receipt write failed`, {
      error: err instanceof Error ? err.message : String(err),
    });
    return { status: 503, body: { ok: false, error: 'db_write_failed' } };
  }

  await emitLegacyConversionEvent({
    tag,
    conversionEventId: recorded.conversionEventId,
    tenantId: resolution.tenantId,
    status: recorded.status,
  });

  if (recorded.status === 'approved') {
    await emitTikTokRevenueSideEffectIfNeeded({
      contract,
      tag,
      providerTxnId,
      tenantId: resolution.tenantId,
      linkId: resolution.linkId,
      grossAmount,
      commission,
      nowSec,
    });
  }

  return {
    status: 200,
    body: {
      ok: true,
      network: contract.slug,
      conversionEventId: recorded.conversionEventId,
      transactionId: providerTxnId,
      tenantId: resolution.tenantId,
      commissionUsd: commission,
      status: recorded.status,
      statusChanged: recorded.statusChanged,
    },
  };
}
