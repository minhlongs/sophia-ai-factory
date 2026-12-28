/**
 * Tracking Click and Conversion Operations
 *
 * Layer: land/tracking
 */

import { createServerClient } from '@/seed/db/client';
import {
  encodeCompositeSubId,
  generateShortClickId,
} from '@/seed/affiliate/composite-sub-id';
import type { PostbackPayload } from './types';
import { generateShortId, hashIp, getTenantSecret } from './crypto-id';
import {
  syncClickToPersonaHookVaultBestEffort,
  syncConversionToPersonaHookVaultBestEffort,
} from './hook-vault-attribution-sync';

const CAMPAIGN_OWNERSHIP_TABLES = [
  'tracking_links',
  'agent_campaign_approvals',
  'affiliate_execution_runs',
] as const;

type OwnershipTable = (typeof CAMPAIGN_OWNERSHIP_TABLES)[number];

const PREVIEW_OR_CRAWLER_UA_RE =
  /(bot|crawler|spider|slurp|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|whatsapp|linkedinbot|embedly|quora link preview|pinterest|google-inspectiontool|mediapartners-google|apis-google|headlesschrome|lighthouse)/i;
const SAFE_CAMPAIGN_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_VAULT_LIFECYCLE_SUB_ID_RE = /^vlt_[a-zA-Z0-9_-]{3,80}$/;
const MISSING_SOURCE_CAMPAIGN_COL_RE =
  /(?:no such column|has no column named).*source_campaign_id|source_campaign_id.*does not exist/i;

function isMissingSourceCampaignColumnError(err: unknown): boolean {
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message ?? '')
          : '';
  return MISSING_SOURCE_CAMPAIGN_COL_RE.test(msg);
}

function extractSafeSourceCampaignId(requestUrl: string | undefined): string | null {
  if (!requestUrl) return null;
  try {
    const cid = new URL(requestUrl).searchParams.get('cid')?.trim() ?? '';
    return SAFE_CAMPAIGN_ID_RE.test(cid) ? cid : null;
  } catch {
    return null;
  }
}

export function extractSafeVaultLifecycleSubId(requestUrl: string | undefined): string | null {
  if (!requestUrl) return null;
  try {
    const subId = new URL(requestUrl).searchParams.get('sub_id')?.trim() ?? '';
    return SAFE_VAULT_LIFECYCLE_SUB_ID_RE.test(subId) ? subId : null;
  } catch {
    return null;
  }
}

function assertSafeRedirectUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to throw below.
  }
  throw new Error('Invalid destination URL');
}

const PARTNERSTACK_HOST_RE = /(^|\.)(partnerstack\.com|grsm\.io|pscr\.pt)$/i;
const FIRSTPROMOTER_HOST_RE = /(^|\.)firstpromoter\.com$/i;
const IMPACT_HOST_RE = /(^|\.)(impact\.com|sjv\.io|evyy\.net|pxf\.io)$/i;

function applyNetworkSubTrackingParams(
  parsed: URL,
  compositeSubId: string,
  vaultLifecycleSubId?: string | null,
): void {
  const host = parsed.hostname.toLowerCase();
  const params = parsed.searchParams;
  const isPartnerStack = params.has('ps_partner_key') || PARTNERSTACK_HOST_RE.test(host);
  const isImpact =
    params.has('irclickid') || params.has('irgwc') || IMPACT_HOST_RE.test(host);

  if (isPartnerStack) {
    params.set('subId', compositeSubId);
  }
  if (params.has('fpr') || FIRSTPROMOTER_HOST_RE.test(host)) {
    params.set('fp_sid', compositeSubId);
  }
  if (isImpact) {
    params.set('subId1', compositeSubId);
  }
  if (vaultLifecycleSubId && (isPartnerStack || isImpact)) {
    params.set('subId2', vaultLifecycleSubId);
  }
}

function injectCompositeSubId(
  destinationUrl: string,
  linkId: string,
  clickId: string,
  vaultLifecycleSubId?: string | null,
): string {
  try {
    const parsed = new URL(destinationUrl);
    const compositeSubId = encodeCompositeSubId(linkId, clickId);
    parsed.searchParams.set('sub_id', compositeSubId);
    if (vaultLifecycleSubId) {
      parsed.searchParams.set('sub_id2', vaultLifecycleSubId);
    }
    applyNetworkSubTrackingParams(parsed, compositeSubId, vaultLifecycleSubId);
    return parsed.toString();
  } catch {
    return destinationUrl;
  }
}

async function hasCampaignRowInTable(
  db: ReturnType<typeof createServerClient>,
  table: OwnershipTable,
  tenantId: string,
  campaignId: string,
): Promise<boolean> {
  try {
    if (typeof db.prepare === 'function') {
      const hit = await db
        .prepare(`SELECT 1 AS found FROM ${table} WHERE tenant_id = ? AND campaign_id = ? LIMIT 1`)
        .bind(tenantId, campaignId)
        .first<{ found: number }>();
      return Boolean(hit);
    }
    const query = db.from(table);
    if (typeof query?.select !== 'function') return false;
    const res = await query
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('campaign_id', campaignId)
      .limit(1);
    if (res?.error) return false;
    const rows = Array.isArray(res?.data) ? res.data : res?.data ? [res.data] : [];
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function verifyCampaignBelongsToTenant(
  db: ReturnType<typeof createServerClient>,
  tenantId: string,
  campaignId: string,
): Promise<boolean> {
  for (const table of CAMPAIGN_OWNERSHIP_TABLES) {
    if (await hasCampaignRowInTable(db, table, tenantId, campaignId)) {
      return true;
    }
  }
  return false;
}

async function insertClickRow(
  db: ReturnType<typeof createServerClient>,
  basePayload: Record<string, unknown>,
  sourceCampaignId: string | null,
): Promise<void> {
  if (!sourceCampaignId) {
    await db.from('tracking_clicks').insert(basePayload);
    return;
  }
  try {
    const insertRes = await db.from('tracking_clicks').insert({
      ...basePayload,
      source_campaign_id: sourceCampaignId,
    });
    if (insertRes?.error && isMissingSourceCampaignColumnError(insertRes.error)) {
      await db.from('tracking_clicks').insert(basePayload);
    }
  } catch (err: unknown) {
    if (isMissingSourceCampaignColumnError(err)) {
      await db.from('tracking_clicks').insert(basePayload);
    } else {
      throw err;
    }
  }
}

export function isPreviewOrCrawlerBot(userAgent: string): boolean {
  return Boolean(userAgent) && PREVIEW_OR_CRAWLER_UA_RE.test(userAgent);
}

/**
 * Record a click on a tracking link.
 * Extracts metadata from the incoming request.
 * Returns the destination URL for 302 redirect.
 */
export async function recordClick(
  linkId: string,
  request: Request,
): Promise<string> {
  const db = createServerClient();

  // Fetch link with tenant for privacy scope
  const { data, error } = await db
    .from('tracking_links')
    .select('destination_url,tenant_id,active')
    .eq('id', linkId)
    .single();

  if (error || !data) throw new Error('Link not found');

  const row = data as { destination_url: string; tenant_id: string; active: number };

  if (!row.active) throw new Error('Link inactive');

  const safeDestination = assertSafeRedirectUrl(row.destination_url);

  // Extract request metadata
  const headers = request.headers as unknown as { get(name: string): string | null };
  const rawIp =
    headers.get('cf-connecting-ip') ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '';
  const country = headers.get('cf-ipcountry') ?? '';
  const userAgent = headers.get('user-agent') ?? '';
  const referrer = headers.get('referer') ?? '';

  // Allow link previews/crawlers to resolve the destination without polluting click metrics.
  if (isPreviewOrCrawlerBot(userAgent)) {
    return safeDestination;
  }

  const ipHash = rawIp
    ? await hashIp(rawIp, getTenantSecret(row.tenant_id))
    : null;

  const clickId = generateShortClickId();
  const now = new Date().toISOString();
  const candidateCampaignId = extractSafeSourceCampaignId(request.url);
  const sourceCampaignId =
    candidateCampaignId && (await verifyCampaignBelongsToTenant(db, row.tenant_id, candidateCampaignId))
      ? candidateCampaignId
      : null;

  const basePayload = {
    id: clickId,
    link_id: linkId,
    ts: now,
    ip_hash: ipHash,
    user_agent: userAgent.slice(0, 512), // cap UA length
    referrer: referrer.slice(0, 1024),
    country: country.slice(0, 10),
  };

  await insertClickRow(db, basePayload, sourceCampaignId);
  await syncClickToPersonaHookVaultBestEffort(db, {
    tenantId: row.tenant_id,
    linkId,
    sourceCampaignId,
    nowIso: now,
  });

  const vaultLifecycleSubId = extractSafeVaultLifecycleSubId(request.url);
  return injectCompositeSubId(safeDestination, linkId, clickId, vaultLifecycleSubId);
}

/**
 * Record an affiliate network S2S postback conversion.
 */
export async function recordConversion(
  linkId: string,
  network: string,
  payload: PostbackPayload,
): Promise<void> {
  const conversionId = generateShortId() + generateShortId();
  const now = new Date().toISOString();

  const db = createServerClient();
  await db.from('tracking_conversions').insert({
    id: conversionId,
    link_id: linkId,
    network: network.slice(0, 64),
    external_conversion_id: payload.externalConversionId?.toString().slice(0, 128) ?? null,
    amount_usd: typeof payload.amountUsd === 'number' ? payload.amountUsd : null,
    ts: now,
    raw_payload: JSON.stringify(payload).slice(0, 4096),
  });
}

export interface IdempotentConversionResult {
  conversionId: string | null;
  /** True when a previous postback with the same provider receipt already stored a row. */
  duplicate: boolean;
}

/**
 * Record an S2S postback conversion exactly once per provider receipt.
 *
 * Uses raw D1 with `ON CONFLICT DO NOTHING` against the partial unique index
 * from migration 0487 (`link_id, network, external_conversion_id`). Replays
 * return `{ duplicate: true }` instead of writing a second row. Rows without a
 * provider receipt id keep legacy append behavior (the index only covers
 * non-NULL receipt ids).
 *
 * The caller must have resolved + verified the tenant (link ownership and
 * HMAC) before calling: tenant is inherited from tracking_links via link_id.
 */
export async function recordConversionIdempotent(
  db: D1Database,
  linkId: string,
  network: string,
  payload: PostbackPayload,
): Promise<IdempotentConversionResult> {
  const conversionId = generateShortId() + generateShortId();
  const now = new Date().toISOString();
  const externalId = payload.externalConversionId?.toString().slice(0, 128) ?? null;

  const res = await db
    .prepare(
      `INSERT INTO tracking_conversions
         (id, link_id, network, external_conversion_id, amount_usd, ts, raw_payload)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(link_id, network, external_conversion_id, amount_usd)
         WHERE external_conversion_id IS NOT NULL DO NOTHING`,
    )
    .bind(
      conversionId,
      linkId,
      network.slice(0, 64),
      externalId,
      typeof payload.amountUsd === 'number' ? payload.amountUsd : null,
      now,
      JSON.stringify(payload).slice(0, 4096),
    )
    .run();

  if ((res.meta?.changes ?? 0) === 0 && externalId !== null) {
    return { conversionId: null, duplicate: true };
  }

  await syncConversionToPersonaHookVaultBestEffort(db, {
    linkId,
    amountUsd: payload.amountUsd,
    nowIso: now,
  });

  return { conversionId, duplicate: false };
}
