/**
 * D1-Backed 7-Day SaaS Proof Card Cache (Node 1)
 *
 * Caches extracted `SaasProofCard` payloads in `tenant_settings` under
 * `namespace = 'proof_card:<sha256_prefix>'` for 7 days (zero new D1 migration).
 * Best-effort: cache/fetch errors never block campaign dispatch.
 *
 * Layer: land/factory/url-to-revenue
 * @module land/factory/url-to-revenue/saas-proof-card-cache
 */

import type { D1Database } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import {
  extractSaasProofCard,
  type ExtractSaasProofCardOptions,
  type SaasProofCard,
} from './saas-proof-card-extractor';

export const PROOF_CARD_CACHE_TTL_MS = 7 * 24 * 3_600_000;

interface CachedProofCardEnvelope {
  readonly expiresAtMs: number;
  readonly card: SaasProofCard;
}

export function normalizeProofCardUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${path}`;
  } catch {
    return null;
  }
}

export async function computeProofCardCacheNamespace(normalizedUrl: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizedUrl);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `proof_card:${hex.slice(0, 32)}`;
}

async function readCachedProofCard(
  db: D1Database | null,
  tenantId: string,
  namespace: string,
  nowMs: number,
): Promise<SaasProofCard | null> {
  if (!db) return null;
  try {
    const row = await db
      .prepare(`SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1`)
      .bind(tenantId, namespace)
      .first<{ value?: string | null }>();
    if (!row?.value) return null;
    const parsed = JSON.parse(row.value) as Partial<CachedProofCardEnvelope>;
    const valid =
      typeof parsed.expiresAtMs === 'number' &&
      parsed.expiresAtMs > nowMs &&
      parsed.card &&
      typeof parsed.card.title === 'string';
    return valid ? (parsed.card as SaasProofCard) : null;
  } catch {
    return null;
  }
}

async function writeCachedProofCard(
  db: D1Database | null,
  tenantId: string,
  namespace: string,
  card: SaasProofCard,
  nowMs: number,
): Promise<void> {
  if (!db) return;
  const envelope: CachedProofCardEnvelope = {
    expiresAtMs: nowMs + PROOF_CARD_CACHE_TTL_MS,
    card,
  };
  try {
    await db
      .prepare(
        `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT(tenant_id, namespace) DO UPDATE SET
           value = excluded.value,
           updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(crypto.randomUUID(), tenantId, namespace, JSON.stringify(envelope))
      .run();
  } catch {
    // Cache write failure is non-fatal
  }
}

export async function getCachedOrExtractSaasProofCard(params: {
  readonly db: D1Database | null;
  readonly tenantId: string;
  readonly productUrl: string;
  readonly nowMs?: number;
  readonly extractOptions?: ExtractSaasProofCardOptions;
}): Promise<{ readonly card: SaasProofCard | null; readonly cacheHit: boolean }> {
  const normalizedUrl = normalizeProofCardUrl(params.productUrl);
  if (!normalizedUrl) return { card: null, cacheHit: false };

  const nowMs = params.nowMs ?? Date.now();
  const namespace = await computeProofCardCacheNamespace(normalizedUrl);
  const cached = await readCachedProofCard(params.db, params.tenantId, namespace, nowMs);
  if (cached) return { card: cached, cacheHit: true };

  try {
    const card = await extractSaasProofCard(params.productUrl, params.extractOptions);
    await writeCachedProofCard(params.db, params.tenantId, namespace, card, nowMs);
    return { card, cacheHit: false };
  } catch (err) {
    logger.warn('getCachedOrExtractSaasProofCard: extraction failed (best-effort)', {
      tenantId: params.tenantId,
      error: err instanceof Error ? err.message : String(err),
    });
    return { card: null, cacheHit: false };
  }
}
