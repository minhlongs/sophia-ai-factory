import { NextRequest, NextResponse } from 'next/server';
import { recordConversionIdempotent } from '@/land/tracking/edge-link';
import { getD1 } from '@/seed/db/client';
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id';
import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
import { logInvalidSignature, verifyPostbackSignature } from './signature-verifier';
import { KNOWN_NETWORKS, PostbackSchema } from './types';
import { processSaasCryptoPostback } from '@/land/affiliates/postbacks/saas-crypto-postback-service';
import type { SaasCryptoNetwork } from '@/land/affiliates/postbacks/saas-crypto-postback-types';
import {
  pickCredentialSecret,
  resolveNetworkSecret,
} from '@/land/postback/network-secret-resolver';
import { getCredentials, type AffiliateNetwork } from '@/land/affiliates/credentials';

const DOMAIN_B_NETWORKS = new Set<string>([
  'partnerstack',
  'rewardful',
  'dub',
  'dub-partners',
  'firstpromoter',
  'tolt',
  'binance',
  'binance-link',
  'bybit',
]);

/** Allow-listed slugs with no signature-verifier branch yet: fail closed with guidance. */
const UNSUPPORTED_VERIFIER_NETWORKS = new Set<string>(['impact', 'cj', 'generic']);

const TENANT_GUIDANCE =
  'Bind the postback to a workspace: pass a tracking link id (link_id/sub_id) ' +
  'created in the workspace, or a tenant_id whose workspace stores this ' +
  'network credential. See docs/postback-tenant-migration.md (VI/EN).';

/** Domain B service error → HTTP status: permanent (4xx) vs transient (503) vs ack (200). */
const DOMAIN_B_STATUS: Record<string, number> = {
  ZERO_COMMISSION: 200,
  INVALID_SIGNATURE: 401,
  MALFORMED_JSON: 400,
  INVALID_COMMISSION: 422,
  TENANT_REQUIRED: 422,
  SECRET_NOT_CONFIGURED: 503,
  DB_WRITE_FAILED: 503,
};

function normalizeDomainBNetwork(net: string): SaasCryptoNetwork | null {
  if (net === 'binance-link' || net === 'binance') return 'binance';
  if (net === 'dub' || net === 'dub-partners') return 'dub';
  if (
    net === 'bybit' ||
    net === 'partnerstack' ||
    net === 'rewardful' ||
    net === 'firstpromoter' ||
    net === 'tolt'
  ) {
    return net;
  }
  return null;
}

const STRICT_BASE62_LINK_ID_RE = /^[0-9A-Za-z]{8}$/;
const EXPLICIT_TRACKING_LINK_ID_RE = /^[0-9A-Za-z_-]{8}$/;

const PRIMARY_TRACKING_KEYS = [
  'link_id',
  'sub_id',
  'subId',
  'subUid',
  'affiliate_sub_id',
  'fp_sid',
  'subId1',
  'tid',
  'click_id',
  'clickId',
] as const;

function asPlainObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

interface CandidateLinkRefEntry {
  raw: unknown;
  strictBase62: boolean;
}

function collectCandidateLinkRefs(
  url: URL,
  body: Record<string, unknown>,
): CandidateLinkRefEntry[] {
  const data = asPlainObject(body.data);
  const conv = asPlainObject(body.conversion);
  const dataClick = asPlainObject(data.click);
  const bodyClick = asPlainObject(body.click);
  const candidates: CandidateLinkRefEntry[] = [];

  for (const key of PRIMARY_TRACKING_KEYS) {
    candidates.push(
      { raw: body[key], strictBase62: false },
      { raw: data[key], strictBase62: false },
      { raw: url.searchParams.get(key), strictBase62: false },
    );
  }
  candidates.push(
    { raw: dataClick.id, strictBase62: false },
    { raw: bodyClick.id, strictBase62: false },
    { raw: conv.sub_id, strictBase62: false },
    { raw: data.ref_id, strictBase62: true },
    { raw: body.ref_id, strictBase62: true },
    { raw: url.searchParams.get('ref_id'), strictBase62: true },
  );
  return candidates;
}

function extractCandidateLinkRef(
  request: NextRequest,
  body: Record<string, unknown>,
): { linkId: string | null; clickId: string | null } {
  const url = new URL(request.url);
  for (const { raw, strictBase62 } of collectCandidateLinkRefs(url, body)) {
    if (typeof raw !== 'string' || raw.trim().length === 0) continue;
    const parsed = parseCompositeSubId(raw);
    const pattern = strictBase62 ? STRICT_BASE62_LINK_ID_RE : EXPLICIT_TRACKING_LINK_ID_RE;
    if (pattern.test(parsed.linkId)) {
      return { linkId: parsed.linkId, clickId: parsed.clickId };
    }
  }
  return { linkId: null, clickId: null };
}

function extractExplicitTenantId(request: NextRequest, body: Record<string, unknown>): string | null {
  const url = new URL(request.url);
  const raw = body.tenant_id ?? body.tenantId ?? url.searchParams.get('tenant_id');
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

async function resolveTenantSecretFallback(
  db: D1Database,
  network: SaasCryptoNetwork,
  tenantId: string,
): Promise<string | null> {
  const creds = await getCredentials(db, tenantId, network as unknown as AffiliateNetwork);
  if (!creds) return null;
  return pickCredentialSecret(network, creds);
}

async function parsePostbackJsonBody(
  request: NextRequest,
): Promise<{ ok: true; rawBody: string; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Failed to read request body' }, { status: 400 }) };
  }

  try {
    const parsedJson: unknown = JSON.parse(rawBody);
    if (parsedJson === null || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
      return { ok: false, response: NextResponse.json({ error: 'Invalid JSON object' }, { status: 400 }) };
    }
    return { ok: true, rawBody, body: parsedJson as Record<string, unknown> };
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) };
  }
}

async function resolvePostbackTenant(
  db: D1Database,
  candidateLinkId: string | null,
  explicitTenantId: string | null,
): Promise<{ ok: true; tenantId: string } | { ok: false; response: NextResponse }> {
  const linkRow = candidateLinkId
    ? await db
        .prepare('SELECT tenant_id FROM tracking_links WHERE id = ? LIMIT 1')
        .bind(candidateLinkId)
        .first<{ tenant_id: string }>()
    : null;

  if (candidateLinkId && !linkRow) {
    return { ok: false, response: NextResponse.json({ error: 'Tracking link not found' }, { status: 404 }) };
  }

  // No 'default'/global tenant fallback: without a verified link or an explicit
  // tenant hint bound to that tenant's credential, the request cannot be
  // attributed to any workspace and must fail closed.
  const tenantId = linkRow?.tenant_id ?? explicitTenantId;
  if (!tenantId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'tenant_unresolvable', guidance: TENANT_GUIDANCE },
        { status: 422 },
      ),
    };
  }
  return { ok: true, tenantId };
}

async function handleDomainBPostback(args: {
  db: D1Database;
  network: string;
  domainBNet: SaasCryptoNetwork;
  tenantId: string;
  candidateLinkId: string | null;
  rawBody: string;
  request: NextRequest;
}): Promise<NextResponse> {
  const { db, network, domainBNet, tenantId, candidateLinkId, rawBody, request } = args;
  const secret =
    (candidateLinkId ? await resolveNetworkSecret(db, network, candidateLinkId) : null) ??
    (await resolveTenantSecretFallback(db, domainBNet, tenantId)) ??
    '';
  const sigHeader =
    request.headers.get('x-signature') ||
    request.headers.get('pstack-signature') ||
    request.headers.get('x-rewardful-signature') ||
    request.headers.get('dub-signature') ||
    request.headers.get('x-dub-signature') ||
    request.headers.get('x-firstpromoter-signature') ||
    request.headers.get('x-tolt-signature') ||
    '';

  const outcome = await processSaasCryptoPostback({
    db,
    tenantId,
    network: domainBNet,
    rawBody,
    signature: sigHeader,
    secret,
  });

  if (!outcome.success) {
    const errCode = outcome.error ?? 'UNKNOWN';
    const st = DOMAIN_B_STATUS[errCode] ?? 500;
    return NextResponse.json(
      st === 200 ? { ok: true, skipped: 'ZERO_COMMISSION' } : { ok: false, error: errCode },
      { status: st },
    );
  }

  if (!outcome.isIdempotentDuplicate) {
    try {
      await inngest.send({
        name: 'conversion.created',
        data: {
          conversionEventId: outcome.ledgerRowId ?? outcome.eventId,
          tenantId,
          sourceTable: 'workspace_external_commissions',
        },
      });
    } catch (emitErr) {
      logger.warn('[postback] Domain B conversion.created emit failed (non-fatal)', {
        eventId: outcome.eventId,
        ledgerRowId: outcome.ledgerRowId,
        error: emitErr instanceof Error ? emitErr.message : String(emitErr),
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      eventId: outcome.eventId,
      duplicate: outcome.isIdempotentDuplicate ?? false,
    },
    { status: 200 },
  );
}

async function verifySignatureOrReject(args: {
  db: D1Database;
  network: string;
  keyHint: string;
  candidateLinkId: string | null;
  rawBody: string;
  request: NextRequest;
  body: Record<string, unknown>;
}): Promise<NextResponse | null> {
  const { db, network, keyHint, candidateLinkId, rawBody, request, body } = args;
  const route = `/api/postback/${network}`;
  try {
    const valid = await verifyPostbackSignature(db, network, keyHint, rawBody, request, body);
    if (!valid) {
      logger.error('[postback] Invalid signature — rejected', { network, linkId: candidateLinkId });
      await logInvalidSignature(db, network, route);
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
    return null;
  } catch (sigErr) {
    const msg = sigErr instanceof Error ? sigErr.message : String(sigErr);
    logger.error('[postback] Signature verification error', { network, error: msg });
    return NextResponse.json({ error: 'Signature verification failed' }, { status: 500 });
  }
}

async function recordGenericConversion(
  db: D1Database,
  network: string,
  tenantId: string,
  body: Record<string, unknown>,
  candidateClickId: string | null,
): Promise<NextResponse> {
  try {
    const parsedLink = parseCompositeSubId(String(body.link_id));
    const baseLinkId = parsedLink.linkId || String(body.link_id);
    const clickId = parsedLink.clickId ?? candidateClickId;
    const payloadWithClick = clickId ? { ...body, click_id: clickId } : { ...body };
    const recorded = await recordConversionIdempotent(db, baseLinkId, network, {
      externalConversionId: typeof body.external_id === 'string' ? body.external_id : undefined,
      amountUsd: typeof body.amount_usd === 'number' ? body.amount_usd : undefined,
      ...payloadWithClick,
    });
    if (!recorded.duplicate && recorded.conversionId) {
      try {
        await inngest.send({
          name: 'conversion.created',
          data: {
            conversionEventId: recorded.conversionId,
            tenantId,
            sourceTable: 'tracking_conversions',
          },
        });
      } catch (emitErr) {
        logger.warn('[postback] Generic conversion.created emit failed (non-fatal)', {
          conversionId: recorded.conversionId,
          error: emitErr instanceof Error ? emitErr.message : String(emitErr),
        });
      }
    }
    return NextResponse.json(
      { ok: true, conversionId: recorded.conversionId, duplicate: recorded.duplicate },
      { status: 200 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn('[postback] Conversion failed to record', { network, error: message });
    // A storage failure is transient from the provider's view: ask for a retry
    // instead of recording a false success or a misleading validation error.
    return NextResponse.json({ ok: false, error: 'db_write_failed' }, { status: 503 });
  }
}

export async function handlePostbackRoute(
  request: NextRequest,
  { params }: { params: Promise<{ network: string }> },
): Promise<NextResponse> {
  const { network } = await params;

  if (!KNOWN_NETWORKS.has(network)) {
    return NextResponse.json({ error: 'Unknown network' }, { status: 404 });
  }

  if (UNSUPPORTED_VERIFIER_NETWORKS.has(network)) {
    return NextResponse.json(
      {
        error: 'network_not_supported',
        network,
        guidance:
          `No signature verifier is configured for '${network}' yet. ` +
          'Store the network credential in the workspace and use a supported ' +
          `network slug. ${TENANT_GUIDANCE}`,
      },
      { status: 501 },
    );
  }

  const parsedBodyRes = await parsePostbackJsonBody(request);
  if (!parsedBodyRes.ok) return parsedBodyRes.response;
  const { rawBody, body } = parsedBodyRes;

  const isDomainB = DOMAIN_B_NETWORKS.has(network);
  const { linkId: candidateLinkId, clickId: candidateClickId } = extractCandidateLinkRef(
    request,
    body,
  );
  const explicitTenantId = extractExplicitTenantId(request, body);

  const schemaBody =
    typeof body.link_id === 'string'
      ? { ...body, link_id: parseCompositeSubId(body.link_id).linkId }
      : body;
  if (!isDomainB && !PostbackSchema.safeParse(schemaBody).success) {
    return NextResponse.json({ error: 'Missing required field: link_id' }, { status: 422 });
  }
  if (isDomainB && !candidateLinkId && !explicitTenantId) {
    return NextResponse.json(
      { error: 'Missing required field: link_id or tenant_id' },
      { status: 422 },
    );
  }

  const db = await getD1();
  if (!db) {
    logger.error('[postback] D1 unavailable');
    return NextResponse.json({ error: 'service_unavailable' }, { status: 503 });
  }

  const tenantRes = await resolvePostbackTenant(db, candidateLinkId, explicitTenantId);
  if (!tenantRes.ok) return tenantRes.response;
  const { tenantId } = tenantRes;

  const sigRejection = await verifySignatureOrReject({
    db,
    network,
    keyHint: candidateLinkId ?? tenantId,
    candidateLinkId,
    rawBody,
    request,
    body,
  });
  if (sigRejection) return sigRejection;

  const domainBNet = normalizeDomainBNetwork(network);
  if (domainBNet && isDomainB) {
    return handleDomainBPostback({
      db,
      network,
      domainBNet,
      tenantId,
      candidateLinkId,
      rawBody,
      request,
    });
  }

  return recordGenericConversion(db, network, tenantId, body, candidateClickId);
}
