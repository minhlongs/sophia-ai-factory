/**
 * Workspace Empirical EPC Overlay for ZAi Deal Radar
 *
 * Aggregates real per-tenant click, conversion, and revenue telemetry from
 * D1 `tracking_links`, `tracking_clicks`, and `tracking_conversions` tables
 * and maps it onto normalized SaaS deal domains.
 *
 * Layer: forest/actions
 * @module forest/actions/zai-empirical-epc-overlay
 */

import type { D1Database } from '@/seed/db/client';

export interface WorkspaceDomainEmpiricalStats {
  readonly clicks: number;
  readonly conversions: number;
  readonly revenueUsd: number;
  readonly epcUsd: number;
  readonly autoPauseRecommended: boolean;
}

interface RawEmpiricalLinkRow {
  readonly destination_url?: unknown;
  readonly clicks?: unknown;
  readonly conversions?: unknown;
  readonly revenue_usd?: unknown;
}

const MAX_ACTIVE_LINKS_PER_TENANT = 200;
const AUTO_PAUSE_MIN_CLICKS = 30;

const REDIRECT_SUBDOMAIN_PREFIXES = new Set([
  'try',
  'go',
  'get',
  'ref',
  'aff',
  'affiliate',
  'partner',
  'partners',
  'join',
  'start',
  'promo',
  'link',
  'links',
  'track',
  'click',
]);

const SECOND_LEVEL_CC_SLDS = new Set(['co', 'com', 'org', 'net', 'gov', 'edu', 'ac']);

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toFiniteNonNeg(value: unknown, integer = false): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return integer ? Math.trunc(num) : num;
}

function extractHostname(trimmed: string): string | null {
  const isHttp = /^https?:\/\//i.test(trimmed);
  if (
    !isHttp &&
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed) &&
    !/^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(trimmed)
  ) {
    return null;
  }
  try {
    return new URL(isHttp ? trimmed : `https://${trimmed}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Normalize a destination URL or bare domain to a canonical root-ish hostname.
 * Strips leading `www.` and known affiliate redirect subdomains (e.g. `try.elevenlabs.io` -> `elevenlabs.io`).
 */
export function normalizeEmpiricalDomain(rawUrlOrDomain: string): string | null {
  const trimmed = rawUrlOrDomain.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  const rawHost = extractHostname(trimmed);
  if (!rawHost) return null;

  const hostname = rawHost.replace(/\.+$/, '').replace(/^www\./, '');
  if (!hostname || !hostname.includes('.')) return null;

  const parts = hostname.split('.');
  if (parts.some((part) => !part)) return null;

  const last = parts[parts.length - 1] ?? '';
  const secondLast = parts[parts.length - 2] ?? '';
  const minPartsToStrip = last.length === 2 && SECOND_LEVEL_CC_SLDS.has(secondLast) ? 4 : 3;

  if (parts.length >= minPartsToStrip && REDIRECT_SUBDOMAIN_PREFIXES.has(parts[0] ?? '')) {
    return parts.slice(1).join('.');
  }

  return hostname;
}

function aggregateEmpiricalRows(
  rows: readonly RawEmpiricalLinkRow[],
): Map<string, WorkspaceDomainEmpiricalStats> {
  const accumulators = new Map<string, { clicks: number; conversions: number; revenueUsd: number }>();

  for (const row of rows) {
    if (typeof row.destination_url !== 'string') continue;
    const domain = normalizeEmpiricalDomain(row.destination_url);
    if (!domain) continue;

    const clicks = toFiniteNonNeg(row.clicks, true);
    const conversions = toFiniteNonNeg(row.conversions, true);
    const revenueUsd = toFiniteNonNeg(row.revenue_usd, false);
    if (clicks === 0 && conversions === 0) continue;

    const prev = accumulators.get(domain) ?? { clicks: 0, conversions: 0, revenueUsd: 0 };
    prev.clicks += clicks;
    prev.conversions += conversions;
    prev.revenueUsd += revenueUsd;
    accumulators.set(domain, prev);
  }

  const result = new Map<string, WorkspaceDomainEmpiricalStats>();
  for (const [domain, acc] of accumulators.entries()) {
    result.set(domain, {
      clicks: acc.clicks,
      conversions: acc.conversions,
      revenueUsd: round2(acc.revenueUsd),
      epcUsd: acc.clicks > 0 ? round2(acc.revenueUsd / acc.clicks) : 0,
      autoPauseRecommended: acc.clicks >= AUTO_PAUSE_MIN_CLICKS && acc.conversions === 0,
    });
  }
  return result;
}

/**
 * Load real workspace empirical EPC telemetry grouped by normalized destination domain.
 * Fails open to an empty Map when D1 is unavailable or tracking tables are absent in unit tests.
 */
export async function loadWorkspaceEmpiricalEpcByDomain(
  db: D1Database | null,
  tenantId: string,
): Promise<Map<string, WorkspaceDomainEmpiricalStats>> {
  const normalizedTenantId = tenantId.trim();
  if (!db || typeof db.prepare !== 'function' || !normalizedTenantId) {
    return new Map();
  }

  try {
    const stmt = db.prepare(
      `SELECT
        tl.destination_url AS destination_url,
        (SELECT COUNT(*) FROM tracking_clicks tc WHERE tc.link_id = tl.id) AS clicks,
        (SELECT COUNT(*) FROM tracking_conversions tv WHERE tv.link_id = tl.id) AS conversions,
        (SELECT COALESCE(SUM(tv.amount_usd), 0) FROM tracking_conversions tv WHERE tv.link_id = tl.id) AS revenue_usd
      FROM tracking_links tl
      WHERE tl.tenant_id = ? AND tl.active = 1
      ORDER BY tl.created_at DESC
      LIMIT ${MAX_ACTIVE_LINKS_PER_TENANT}`,
    );

    const bound = stmt.bind(normalizedTenantId);
    if (typeof bound.all !== 'function') {
      return new Map();
    }

    const queryResult = await bound.all<RawEmpiricalLinkRow>();
    const rows = Array.isArray(queryResult?.results) ? queryResult.results : [];
    return aggregateEmpiricalRows(rows);
  } catch {
    return new Map();
  }
}

/**
 * Resolve empirical stats for a deal domain, matching exact normalized domain
 * or aggregating any matching subdomains (e.g. `sub.example.com` -> `example.com`).
 */
export function resolveEmpiricalStatsForDomain(
  statsByDomain: ReadonlyMap<string, WorkspaceDomainEmpiricalStats>,
  dealDomain: string,
): WorkspaceDomainEmpiricalStats | undefined {
  const normalized = normalizeEmpiricalDomain(dealDomain);
  if (!normalized || statsByDomain.size === 0) return undefined;

  const exact = statsByDomain.get(normalized);
  const suffix = `.${normalized}`;
  let clicks = exact?.clicks ?? 0;
  let conversions = exact?.conversions ?? 0;
  let revenueUsd = exact?.revenueUsd ?? 0;
  let matchedSubdomain = false;

  for (const [key, stats] of statsByDomain.entries()) {
    if (key.endsWith(suffix)) {
      clicks += stats.clicks;
      conversions += stats.conversions;
      revenueUsd += stats.revenueUsd;
      matchedSubdomain = true;
    }
  }

  if (!matchedSubdomain) return exact;
  if (clicks === 0 && conversions === 0) return undefined;

  return {
    clicks,
    conversions,
    revenueUsd: round2(revenueUsd),
    epcUsd: clicks > 0 ? round2(revenueUsd / clicks) : 0,
    autoPauseRecommended: clicks >= AUTO_PAUSE_MIN_CLICKS && conversions === 0,
  };
}
