/**
 * ZAi Zero-Migration Multi-Tenant D1 Store (`tenant_settings`)
 *
 * Persists:
 * 1. 7-day shared SaaS domain probe cache under `tenant_id = '__global_zai_cache__'`
 *    (`namespace = 'zai_domain:<normalizedDomain>'`) so concurrent tenants hit D1 in <10ms.
 * 2. Strictly isolated per-tenant CRM bookmarks & human approvals under
 *    `tenant_id = <workspaceId>`, `namespace = 'zai_crm_v1'` (capped to 100 entries).
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-tenant-store
 */

import type { D1Database } from '@/seed/db/client';
import type { ZaiRadarDeal, ZaiTenantCrmEntry } from './zai-radar-types';

export const ZAI_GLOBAL_CACHE_TENANT_ID = '__global_zai_cache__';
export const ZAI_DOMAIN_CACHE_TTL_MS = 604_800_000; // 7 days
export const ZAI_CRM_NAMESPACE = 'zai_crm_v1';
export const ZAI_CRM_MAX_ENTRIES = 100;
export const ZAI_DISMISSED_NAMESPACE = 'zai_dismissed_v1';
export const ZAI_DISMISSED_MAX_DOMAINS = 200;

interface CachedDomainEnvelope {
  readonly expiresAtMs: number;
  readonly deal: ZaiRadarDeal;
}

interface TenantCrmEnvelope {
  readonly entries: ZaiTenantCrmEntry[];
}

interface TenantDismissedEnvelope {
  readonly domains: string[];
}

export function normalizeDismissedDomain(rawDomainOrSlug: string): string {
  const clean = (
    rawDomainOrSlug
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  ).split(':')[0] ?? '';
  if (!clean || clean.length > 255) return '';
  return clean;
}

function buildDomainNamespace(rawDomainOrUrl: string): string {
  const clean =
    rawDomainOrUrl
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? '';
  return `zai_domain:${clean}`;
}

export async function getCachedZaiDomainProbe(
  db: D1Database | null,
  normalizedDomain: string,
  nowMs: number = Date.now(),
): Promise<ZaiRadarDeal | null> {
  if (!db || !normalizedDomain.trim()) return null;
  try {
    const row = await db
      .prepare('SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1')
      .bind(ZAI_GLOBAL_CACHE_TENANT_ID, buildDomainNamespace(normalizedDomain))
      .first<{ value?: string | null }>();
    if (!row?.value) return null;
    const parsed = JSON.parse(row.value) as Partial<CachedDomainEnvelope>;
    const valid =
      typeof parsed.expiresAtMs === 'number' &&
      parsed.expiresAtMs > nowMs &&
      parsed.deal &&
      typeof parsed.deal.domain === 'string';
    return valid ? (parsed.deal as ZaiRadarDeal) : null;
  } catch {
    return null;
  }
}

export async function setCachedZaiDomainProbe(
  db: D1Database | null,
  normalizedDomain: string,
  deal: ZaiRadarDeal,
  nowMs: number = Date.now(),
): Promise<void> {
  if (!db || !normalizedDomain.trim()) return;
  const envelope: CachedDomainEnvelope = {
    expiresAtMs: nowMs + ZAI_DOMAIN_CACHE_TTL_MS,
    deal,
  };
  try {
    await db
      .prepare(
        `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, updated_at)
         VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
         ON CONFLICT(tenant_id, namespace) DO UPDATE SET
           value = excluded.value,
           updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(
        crypto.randomUUID(),
        ZAI_GLOBAL_CACHE_TENANT_ID,
        buildDomainNamespace(normalizedDomain),
        JSON.stringify(envelope),
      )
      .run();
  } catch {
    // Shared cache write failure is non-fatal
  }
}

export async function listTenantZaiCrmEntries(
  db: D1Database | null,
  tenantId: string,
): Promise<ZaiTenantCrmEntry[]> {
  const cleanTenant = tenantId.trim();
  if (!db || !cleanTenant || cleanTenant === ZAI_GLOBAL_CACHE_TENANT_ID) return [];
  try {
    const row = await db
      .prepare('SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1')
      .bind(cleanTenant, ZAI_CRM_NAMESPACE)
      .first<{ value?: string | null }>();
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value) as Partial<TenantCrmEnvelope>;
    if (!Array.isArray(parsed.entries)) return [];
    return parsed.entries
      .filter((item): item is ZaiTenantCrmEntry => Boolean(item && item.deal && typeof item.deal.domain === 'string'))
      .slice(0, ZAI_CRM_MAX_ENTRIES);
  } catch {
    return [];
  }
}

export async function upsertTenantZaiCrmEntry(
  db: D1Database | null,
  tenantId: string,
  entry: ZaiTenantCrmEntry,
): Promise<ZaiTenantCrmEntry[]> {
  const cleanTenant = tenantId.trim();
  if (!db) throw new Error('STORE_UNAVAILABLE');
  if (!cleanTenant || cleanTenant === ZAI_GLOBAL_CACHE_TENANT_ID) {
    throw new Error('INVALID_TENANT_ID');
  }

  const existing = await listTenantZaiCrmEntries(db, cleanTenant);
  const filtered = existing.filter(
    (item) => item.deal.domain !== entry.deal.domain && item.deal.slug !== entry.deal.slug,
  );
  const nextEntries = [entry, ...filtered].slice(0, ZAI_CRM_MAX_ENTRIES);
  const envelope: TenantCrmEnvelope = { entries: nextEntries };

  await db
    .prepare(
      `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, updated_at)
       VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT(tenant_id, namespace) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(crypto.randomUUID(), cleanTenant, ZAI_CRM_NAMESPACE, JSON.stringify(envelope))
    .run();

  return nextEntries;
}

async function writeTenantSettingsJson(
  db: D1Database,
  tenantId: string,
  namespace: string,
  payload: unknown,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, updated_at)
       VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT(tenant_id, namespace) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(crypto.randomUUID(), tenantId, namespace, JSON.stringify(payload))
    .run();
}

export async function listTenantDismissedZaiDomains(
  db: D1Database | null,
  tenantId: string,
): Promise<string[]> {
  const cleanTenant = tenantId.trim();
  if (!db || !cleanTenant || cleanTenant === ZAI_GLOBAL_CACHE_TENANT_ID) return [];
  try {
    const row = await db
      .prepare('SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1')
      .bind(cleanTenant, ZAI_DISMISSED_NAMESPACE)
      .first<{ value?: string | null }>();
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value) as Partial<TenantDismissedEnvelope>;
    if (!Array.isArray(parsed.domains)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of parsed.domains) {
      if (typeof raw !== 'string') continue;
      const norm = normalizeDismissedDomain(raw);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      result.push(norm);
      if (result.length >= ZAI_DISMISSED_MAX_DOMAINS) break;
    }
    return result;
  } catch {
    return [];
  }
}

export async function dismissTenantZaiDomain(
  db: D1Database | null,
  tenantId: string,
  domainOrSlug: string,
  options?: { removeFromCrm?: boolean },
): Promise<{ dismissedDomains: string[]; tenantCrmEntries: ZaiTenantCrmEntry[] }> {
  const cleanTenant = tenantId.trim();
  if (!db) throw new Error('STORE_UNAVAILABLE');
  if (!cleanTenant || cleanTenant === ZAI_GLOBAL_CACHE_TENANT_ID) {
    throw new Error('INVALID_TENANT_ID');
  }
  const normalized = normalizeDismissedDomain(domainOrSlug);
  if (!normalized) {
    throw new Error('INVALID_DOMAIN');
  }

  const [existingDismissed, existingCrm] = await Promise.all([
    listTenantDismissedZaiDomains(db, cleanTenant),
    listTenantZaiCrmEntries(db, cleanTenant),
  ]);

  const nextDismissed = [
    normalized,
    ...existingDismissed.filter((item) => item !== normalized),
  ].slice(0, ZAI_DISMISSED_MAX_DOMAINS);

  await writeTenantSettingsJson(db, cleanTenant, ZAI_DISMISSED_NAMESPACE, {
    domains: nextDismissed,
  } satisfies TenantDismissedEnvelope);

  let nextCrm = existingCrm;
  if (options?.removeFromCrm !== false) {
    const filteredCrm = existingCrm.filter(
      (item) =>
        normalizeDismissedDomain(item.deal.domain) !== normalized &&
        normalizeDismissedDomain(item.deal.slug) !== normalized,
    );
    if (filteredCrm.length !== existingCrm.length) {
      await writeTenantSettingsJson(db, cleanTenant, ZAI_CRM_NAMESPACE, {
        entries: filteredCrm,
      } satisfies TenantCrmEnvelope);
      nextCrm = filteredCrm;
    }
  }

  return { dismissedDomains: nextDismissed, tenantCrmEntries: nextCrm };
}

export async function restoreTenantDismissedZaiDomain(
  db: D1Database | null,
  tenantId: string,
  domainOrSlug?: string,
): Promise<string[]> {
  const cleanTenant = tenantId.trim();
  if (!db) throw new Error('STORE_UNAVAILABLE');
  if (!cleanTenant || cleanTenant === ZAI_GLOBAL_CACHE_TENANT_ID) {
    throw new Error('INVALID_TENANT_ID');
  }

  let nextDismissed: string[];
  if (domainOrSlug !== undefined) {
    const normalized = normalizeDismissedDomain(domainOrSlug);
    if (!normalized) {
      throw new Error('INVALID_DOMAIN');
    }
    nextDismissed = (await listTenantDismissedZaiDomains(db, cleanTenant)).filter(
      (item) => item !== normalized,
    );
  } else {
    nextDismissed = [];
  }

  await writeTenantSettingsJson(db, cleanTenant, ZAI_DISMISSED_NAMESPACE, {
    domains: nextDismissed,
  } satisfies TenantDismissedEnvelope);

  return nextDismissed;
}
