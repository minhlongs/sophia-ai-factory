/**
 * Vietnam Geo-Block Config Store (D1 + KV edge cache + 15s in-memory TTL).
 * Layer: seed/security
 *
 * Always merges process.env.VN_IP_ALLOWLIST_SEED into effectiveAllowlist at
 * evaluation time. Fails open (enabled: false) if both KV and D1 are unavailable.
 */

import { getD1 } from '@/seed/db/client';
import { encryptValue, decryptValue } from '@/seed/crypto/encryption';
import { isValidIpOrCidr } from './ip-cidr-matcher';
import type { GeoBlockPassEntry } from './geo-block-pass';

export const GEO_BLOCK_KV_KEY = 'edge:geo_block_vn:v1';
export const GEO_BLOCK_D1_KEYS = {
  enabled: 'geo_block_vn_enabled',
  allowlistJson: 'geo_block_vn_allowlist_json',
  blockAffiliateRedirects: 'geo_block_vn_block_affiliate_redirects',
  passesJson: 'geo_block_vn_passes_json',
} as const;

export interface GeoBlockAllowlistEntry { cidr: string; label?: string; addedAt?: string; }
export interface VnGeoBlockStoredConfig {
  enabled: boolean;
  allowlist: GeoBlockAllowlistEntry[];
  blockAffiliateRedirects: boolean;
  passes: GeoBlockPassEntry[];
}
export interface SaveVnGeoBlockConfigInput {
  enabled: boolean;
  allowlist: GeoBlockAllowlistEntry[];
  blockAffiliateRedirects: boolean;
  passes?: GeoBlockPassEntry[];
}
export interface VnGeoBlockEffectiveConfig extends VnGeoBlockStoredConfig {
  seedAllowlist: string[];
  effectiveAllowlist: string[];
}
export type VnGeoBlockConfig = VnGeoBlockEffectiveConfig;

const DEFAULT_CONFIG: VnGeoBlockStoredConfig = {
  enabled: false,
  allowlist: [],
  blockAffiliateRedirects: false,
  passes: [],
};

const CACHE_TTL_MS = 15_000;
let cachedConfig: { data: VnGeoBlockStoredConfig; expiresAt: number } | null = null;

export function resetVnGeoBlockCache(): void {
  cachedConfig = null;
}

export function parseSeedAllowlist(raw = process.env.VN_IP_ALLOWLIST_SEED): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed && isValidIpOrCidr(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      valid.push(trimmed);
    }
  }
  return valid;
}

function sanitizeAllowlist(raw: unknown): GeoBlockAllowlistEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: GeoBlockAllowlistEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const cidr = typeof rec.cidr === 'string' ? rec.cidr.trim() : '';
    if (!cidr || !isValidIpOrCidr(cidr) || seen.has(cidr)) continue;
    seen.add(cidr);
    result.push({
      cidr,
      ...(typeof rec.label === 'string' && rec.label.trim() ? { label: rec.label.trim() } : {}),
      ...(typeof rec.addedAt === 'string' && rec.addedAt.trim() ? { addedAt: rec.addedAt.trim() } : {}),
    });
  }
  return result;
}

function sanitizePassEntry(item: unknown): GeoBlockPassEntry | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  const label = typeof rec.label === 'string' ? rec.label.trim() : '';
  const createdAt = typeof rec.createdAt === 'string' ? rec.createdAt.trim() : '';
  if (!id || !label || !createdAt) return null;
  const expiresAt =
    typeof rec.expiresAt === 'string' && rec.expiresAt.trim() ? rec.expiresAt.trim() : null;
  const revokedAt =
    typeof rec.revokedAt === 'string' && rec.revokedAt.trim() ? rec.revokedAt.trim() : null;
  return { id, label, createdAt, expiresAt, revokedAt };
}

function sanitizePasses(raw: unknown): GeoBlockPassEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: GeoBlockPassEntry[] = [];
  for (const item of raw) {
    const entry = sanitizePassEntry(item);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    result.push(entry);
  }
  return result;
}

async function resolveSeedAllowlistRaw(): Promise<string | undefined> {
  if (process.env.VN_IP_ALLOWLIST_SEED) return process.env.VN_IP_ALLOWLIST_SEED;
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    const seed = (ctx.env as Record<string, unknown> | undefined)?.VN_IP_ALLOWLIST_SEED;
    return typeof seed === 'string' && seed.trim() ? seed : undefined;
  } catch {
    return undefined;
  }
}

async function withSeedMerge(stored: VnGeoBlockStoredConfig): Promise<VnGeoBlockEffectiveConfig> {
  const seedAllowlist = parseSeedAllowlist(await resolveSeedAllowlistRaw());
  const effectiveAllowlist = Array.from(new Set([...stored.allowlist.map((e) => e.cidr), ...seedAllowlist]));
  return { ...stored, seedAllowlist, effectiveAllowlist };
}

async function resolveKvNamespace(): Promise<KVNamespace | null> {
  const g = globalThis as Record<string, unknown>;
  if (g.KV_KV && typeof (g.KV_KV as KVNamespace).get === 'function') return g.KV_KV as KVNamespace;
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    const kv = (ctx.env as Record<string, unknown> | undefined)?.KV_KV as KVNamespace | undefined;
    return kv && typeof kv.get === 'function' ? kv : null;
  } catch {
    return null;
  }
}

async function readFromKv(): Promise<VnGeoBlockStoredConfig | null> {
  try {
    const kv = await resolveKvNamespace();
    const raw = kv ? await kv.get(GEO_BLOCK_KV_KEY) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: parsed.enabled === true,
      allowlist: sanitizeAllowlist(parsed.allowlist),
      blockAffiliateRedirects: parsed.blockAffiliateRedirects === true,
      passes: sanitizePasses(parsed.passes),
    };
  } catch {
    return null;
  }
}

function parseJsonArray(raw: string | undefined): unknown {
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

async function readFromD1(existingDb?: D1Database): Promise<VnGeoBlockStoredConfig | null> {
  try {
    const db = existingDb ?? (await getD1());
    if (!db) return null;
    const rows = await db
      .prepare('SELECT key, encrypted_value FROM platform_configs WHERE key IN (?, ?, ?, ?)')
      .bind(
        GEO_BLOCK_D1_KEYS.enabled,
        GEO_BLOCK_D1_KEYS.allowlistJson,
        GEO_BLOCK_D1_KEYS.blockAffiliateRedirects,
        GEO_BLOCK_D1_KEYS.passesJson,
      )
      .all<{ key: string; encrypted_value: string }>();
    const map = new Map<string, string>();
    for (const row of rows.results ?? []) {
      if (row.encrypted_value) map.set(row.key, await decryptValue(row.encrypted_value));
    }
    return {
      enabled: map.get(GEO_BLOCK_D1_KEYS.enabled) === 'true',
      allowlist: sanitizeAllowlist(parseJsonArray(map.get(GEO_BLOCK_D1_KEYS.allowlistJson))),
      blockAffiliateRedirects: map.get(GEO_BLOCK_D1_KEYS.blockAffiliateRedirects) === 'true',
      passes: sanitizePasses(parseJsonArray(map.get(GEO_BLOCK_D1_KEYS.passesJson))),
    };
  } catch {
    return null;
  }
}

const KV_EXPIRATION_TTL_SECONDS = 300;

async function writeToKvBestEffort(config: VnGeoBlockStoredConfig): Promise<void> {
  const kv = await resolveKvNamespace();
  if (!kv) return;
  try {
    await kv.put(GEO_BLOCK_KV_KEY, JSON.stringify(config), {
      expirationTtl: KV_EXPIRATION_TTL_SECONDS,
    });
  } catch {
    try {
      await kv.delete?.(GEO_BLOCK_KV_KEY);
    } catch {
      // Non-fatal: D1 is source of truth
    }
  }
}

export async function getVnGeoBlockConfig(options?: { bypassCache?: boolean }): Promise<VnGeoBlockEffectiveConfig> {
  const now = Date.now();
  if (!options?.bypassCache && cachedConfig && now < cachedConfig.expiresAt) {
    return withSeedMerge(cachedConfig.data);
  }
  const fromKv = options?.bypassCache ? null : await readFromKv();
  if (fromKv) {
    cachedConfig = { data: fromKv, expiresAt: now + CACHE_TTL_MS };
    return withSeedMerge(fromKv);
  }
  const fromD1 = await readFromD1();
  if (fromD1) {
    cachedConfig = { data: fromD1, expiresAt: now + CACHE_TTL_MS };
    await writeToKvBestEffort(fromD1);
    return withSeedMerge(fromD1);
  }
  return withSeedMerge(DEFAULT_CONFIG);
}

async function buildUpsertStatement(db: D1Database, key: string, value: string, userId?: string): Promise<D1PreparedStatement> {
  const encrypted = await encryptValue(value);
  const now = Math.floor(Date.now() / 1000);
  return db
    .prepare(
      `INSERT INTO platform_configs (key, encrypted_value, updated_by, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         encrypted_value = excluded.encrypted_value,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
    )
    .bind(key, encrypted, userId ?? null, now);
}

async function readExistingPassesFromD1(db: D1Database): Promise<GeoBlockPassEntry[] | null> {
  try {
    const row = await db
      .prepare('SELECT encrypted_value FROM platform_configs WHERE key = ?')
      .bind(GEO_BLOCK_D1_KEYS.passesJson)
      .first<{ encrypted_value: string }>();
    if (!row?.encrypted_value) return [];
    const decrypted = await decryptValue(row.encrypted_value);
    return sanitizePasses(parseJsonArray(decrypted));
  } catch {
    return null;
  }
}

export async function saveVnGeoBlockConfig(
  config: SaveVnGeoBlockConfigInput,
  userId?: string,
): Promise<boolean> {
  const db = await getD1();
  if (!db) return false;
  const includePassesWrite = config.passes !== undefined;
  const resolvedPasses = includePassesWrite
    ? sanitizePasses(config.passes)
    : await readExistingPassesFromD1(db);
  if (resolvedPasses === null) return false;

  const sanitized: VnGeoBlockStoredConfig = {
    enabled: Boolean(config.enabled),
    allowlist: sanitizeAllowlist(config.allowlist),
    blockAffiliateRedirects: Boolean(config.blockAffiliateRedirects),
    passes: resolvedPasses,
  };
  const statements = await Promise.all([
    buildUpsertStatement(db, GEO_BLOCK_D1_KEYS.enabled, String(sanitized.enabled), userId),
    buildUpsertStatement(db, GEO_BLOCK_D1_KEYS.allowlistJson, JSON.stringify(sanitized.allowlist), userId),
    buildUpsertStatement(db, GEO_BLOCK_D1_KEYS.blockAffiliateRedirects, String(sanitized.blockAffiliateRedirects), userId),
    ...(includePassesWrite
      ? [buildUpsertStatement(db, GEO_BLOCK_D1_KEYS.passesJson, JSON.stringify(sanitized.passes), userId)]
      : []),
  ]);
  await db.batch(statements);
  await writeToKvBestEffort(sanitized);
  resetVnGeoBlockCache();
  return true;
}

export async function saveVnGeoBlockPasses(
  passes: GeoBlockPassEntry[],
  userId?: string,
): Promise<boolean> {
  const db = await getD1();
  if (!db) return false;
  const current = await readFromD1(db);
  if (current === null) return false;

  const sanitizedPasses = sanitizePasses(passes);
  const stmt = await buildUpsertStatement(
    db,
    GEO_BLOCK_D1_KEYS.passesJson,
    JSON.stringify(sanitizedPasses),
    userId,
  );
  await db.batch([stmt]);
  await writeToKvBestEffort({ ...current, passes: sanitizedPasses });
  resetVnGeoBlockCache();
  return true;
}
