/**
 * Tracking Click and Conversion Operations
 *
 * Layer: land/tracking
 */

import { createServerClient } from '@/seed/db/client';
import type { PostbackPayload } from './types';
import { generateShortId, hashIp, getTenantSecret } from './crypto-id';

const PREVIEW_OR_CRAWLER_UA_RE =
  /(bot|crawler|spider|slurp|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|whatsapp|linkedinbot|embedly|quora link preview|pinterest|google-inspectiontool|mediapartners-google|apis-google|headlesschrome|lighthouse)/i;
const SAFE_CAMPAIGN_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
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

  const clickId = generateShortId() + generateShortId(); // 16-char for clicks
  const now = new Date().toISOString();
  const sourceCampaignId = extractSafeSourceCampaignId(request.url);

  const basePayload = {
    id: clickId,
    link_id: linkId,
    ts: now,
    ip_hash: ipHash,
    user_agent: userAgent.slice(0, 512), // cap UA length
    referrer: referrer.slice(0, 1024),
    country: country.slice(0, 10),
  };

  if (sourceCampaignId) {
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
  } else {
    await db.from('tracking_clicks').insert(basePayload);
  }

  return safeDestination;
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
  return { conversionId, duplicate: false };
}
