/**
 * Self-Bootstrapping D1 Schema & Row Mappers for Owned B2B SaaS Stack Vault.
 *
 * Layer: forest/b2b-vault (imports seed & tree only)
 * @module forest/b2b-vault/b2b-stack-vault-schema
 */

import type { D1Database } from '@/seed/db/client';
import type { CuratedSaasNiche } from '@/tree/affiliate/offers/curated-saas-directory';
import type { RoiLeadTier, RoiUsageMode } from '@/tree/affiliate/geo-landing/geo-roi-calculator';
import type { GeoLocale } from '@/tree/affiliate/geo-landing/geo-affiliate-types';
import type { B2bTrafficChannel } from '@/tree/affiliate/b2b-vault';

export const MAX_WATCHED_SLUGS = 25;
const URL_SAFE_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';

export interface B2bSavedScenarioRecord {
  readonly scenarioId: string;
  readonly tenantScopeId: string;
  readonly slug: string;
  readonly mode: 'review' | 'compare';
  readonly locale: GeoLocale;
  readonly monthlyUnits: number;
  readonly teamSeats: number;
  readonly hourlyRateCents: number;
  readonly usageMode: RoiUsageMode;
  readonly estimatedSpendCents: number;
  readonly estimatedSavingsCents: number;
  readonly breakEvenDays: number | null;
  readonly leadScore: number;
  readonly leadTier: RoiLeadTier;
  readonly creatorRefCode: string | null;
  readonly createdAt: string;
}

export type B2bInvoiceTierCode = 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER';
export type B2bInvoiceBillingRail = 'payoneer_ach_card' | 'swift_usd_wire';

export interface B2bUsdInvoiceRequestRecord {
  readonly invoiceRequestId: string;
  readonly tenantScopeId: string;
  readonly workEmail: string;
  readonly emailDomain: string;
  readonly isWorkEmail: boolean;
  readonly companyName: string;
  readonly tierCode: B2bInvoiceTierCode;
  readonly billingRail: B2bInvoiceBillingRail;
  readonly intent: string;
  readonly partnerRefCode: string | null;
  readonly notes: string | null;
  readonly status: string;
  readonly createdAt: string;
}

export interface B2bStackLeadRecord {
  readonly leadId: string;
  readonly tenantScopeId: string;
  readonly email: string;
  readonly emailDomain: string;
  readonly isWorkEmail: boolean;
  readonly latestScenarioId: string | null;
  readonly primaryNiche: CuratedSaasNiche;
  readonly watchedSlugs: readonly string[];
  readonly leadScore: number;
  readonly leadTier: RoiLeadTier;
  readonly firstTrafficChannel: B2bTrafficChannel;
  readonly creatorRefCode: string | null;
  readonly consentVerified: boolean;
  readonly verifyTokenHash: string | null;
  readonly unsubscribedAt: string | null;
  readonly lastCrossSellStage: number;
  readonly watchPriceDrift: boolean;
  readonly notifiedDriftKeys: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RawScenarioRow {
  scenario_id: string;
  tenant_scope_id: string;
  slug: string;
  mode: string;
  locale: string;
  monthly_units: number;
  team_seats: number;
  hourly_rate_cents: number;
  usage_mode: string;
  estimated_spend_cents: number;
  estimated_savings_cents: number;
  break_even_days: number | null;
  lead_score: number;
  lead_tier: string;
  creator_ref_code?: string | null;
  created_at: string;
}

export interface RawInvoiceRequestRow {
  invoice_request_id: string;
  tenant_scope_id: string;
  work_email: string;
  email_domain: string;
  is_work_email: number;
  company_name: string;
  tier_code: string;
  billing_rail: string;
  intent: string;
  partner_ref_code: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

export interface RawLeadRow {
  lead_id: string;
  tenant_scope_id: string;
  email: string;
  email_domain: string;
  is_work_email: number;
  latest_scenario_id: string | null;
  primary_niche: string;
  watched_slugs_json: string;
  lead_score: number;
  lead_tier: string;
  first_traffic_channel: string;
  creator_ref_code: string | null;
  consent_verified: number;
  verify_token_hash: string | null;
  unsubscribed_at: string | null;
  last_cross_sell_stage: number;
  watch_price_drift?: number;
  notified_drift_keys_json?: string;
  created_at: string;
  updated_at: string;
}

export function generateUrlSafeId(length = 16): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += URL_SAFE_ALPHABET[bytes[i] % URL_SAFE_ALPHABET.length];
  }
  return out;
}

export function parseWatchedSlugs(rawJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((s) => s.trim().toLowerCase());
  } catch {
    return [];
  }
}

export function mergeWatchedSlugs(existing: readonly string[], incomingSlug: string): string[] {
  const cleanIncoming = incomingSlug.trim().toLowerCase();
  const deduped = new Set<string>(existing.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (cleanIncoming) deduped.add(cleanIncoming);
  return Array.from(deduped).slice(0, MAX_WATCHED_SLUGS);
}

export function mapScenarioRow(row: RawScenarioRow): B2bSavedScenarioRecord {
  return {
    scenarioId: row.scenario_id,
    tenantScopeId: row.tenant_scope_id,
    slug: row.slug,
    mode: row.mode === 'compare' ? 'compare' : 'review',
    locale: row.locale === 'vi' ? 'vi' : 'en',
    monthlyUnits: Number(row.monthly_units),
    teamSeats: Number(row.team_seats),
    hourlyRateCents: Number(row.hourly_rate_cents),
    usageMode: (row.usage_mode as RoiUsageMode) || 'scheduled_recurring',
    estimatedSpendCents: Number(row.estimated_spend_cents),
    estimatedSavingsCents: Number(row.estimated_savings_cents),
    breakEvenDays: row.break_even_days === null ? null : Number(row.break_even_days),
    leadScore: Number(row.lead_score),
    leadTier: (row.lead_tier as RoiLeadTier) || 'tier_c_hobby',
    creatorRefCode: row.creator_ref_code ?? null,
    createdAt: row.created_at,
  };
}

export function mapInvoiceRequestRow(row: RawInvoiceRequestRow): B2bUsdInvoiceRequestRecord {
  const tierCode =
    row.tier_code === 'BASIC' ||
    row.tier_code === 'PREMIUM' ||
    row.tier_code === 'ENTERPRISE' ||
    row.tier_code === 'MASTER'
      ? row.tier_code
      : 'PREMIUM';
  const billingRail: B2bInvoiceBillingRail =
    row.billing_rail === 'swift_usd_wire' ? 'swift_usd_wire' : 'payoneer_ach_card';
  return {
    invoiceRequestId: row.invoice_request_id,
    tenantScopeId: row.tenant_scope_id,
    workEmail: row.work_email,
    emailDomain: row.email_domain,
    isWorkEmail: Number(row.is_work_email) === 1,
    companyName: row.company_name,
    tierCode,
    billingRail,
    intent: row.intent,
    partnerRefCode: row.partner_ref_code ?? null,
    notes: row.notes ?? null,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function parseNotifiedDriftKeys(rawJson: string | undefined): string[] {
  if (!rawJson) return [];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function mapLeadRow(row: RawLeadRow): B2bStackLeadRecord {
  return {
    leadId: row.lead_id,
    tenantScopeId: row.tenant_scope_id,
    email: row.email,
    emailDomain: row.email_domain,
    isWorkEmail: Number(row.is_work_email) === 1,
    latestScenarioId: row.latest_scenario_id,
    primaryNiche: row.primary_niche as CuratedSaasNiche,
    watchedSlugs: parseWatchedSlugs(row.watched_slugs_json),
    leadScore: Number(row.lead_score),
    leadTier: row.lead_tier as RoiLeadTier,
    firstTrafficChannel: row.first_traffic_channel as B2bTrafficChannel,
    creatorRefCode: row.creator_ref_code,
    consentVerified: Number(row.consent_verified) === 1,
    verifyTokenHash: row.verify_token_hash,
    unsubscribedAt: row.unsubscribed_at,
    lastCrossSellStage: Number(row.last_cross_sell_stage),
    watchPriceDrift: row.watch_price_drift === undefined ? true : Number(row.watch_price_drift) === 1,
    notifiedDriftKeys: parseNotifiedDriftKeys(row.notified_drift_keys_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const DDL_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS b2b_saved_scenarios (
    scenario_id TEXT PRIMARY KEY,
    tenant_scope_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    mode TEXT NOT NULL,
    locale TEXT NOT NULL,
    monthly_units INTEGER NOT NULL,
    team_seats INTEGER NOT NULL,
    hourly_rate_cents INTEGER NOT NULL,
    usage_mode TEXT NOT NULL,
    estimated_spend_cents INTEGER NOT NULL,
    estimated_savings_cents INTEGER NOT NULL,
    break_even_days INTEGER,
    lead_score INTEGER NOT NULL,
    lead_tier TEXT NOT NULL,
    creator_ref_code TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS b2b_stack_leads (
    lead_id TEXT PRIMARY KEY,
    tenant_scope_id TEXT NOT NULL,
    email TEXT NOT NULL,
    email_domain TEXT NOT NULL,
    is_work_email INTEGER NOT NULL,
    latest_scenario_id TEXT,
    primary_niche TEXT NOT NULL,
    watched_slugs_json TEXT NOT NULL,
    lead_score INTEGER NOT NULL,
    lead_tier TEXT NOT NULL,
    first_traffic_channel TEXT NOT NULL,
    creator_ref_code TEXT,
    consent_verified INTEGER NOT NULL DEFAULT 0,
    verify_token_hash TEXT,
    unsubscribed_at TEXT,
    last_cross_sell_stage INTEGER NOT NULL DEFAULT 0,
    watch_price_drift INTEGER NOT NULL DEFAULT 1,
    notified_drift_keys_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(tenant_scope_id, email)
  )`,
  `CREATE TABLE IF NOT EXISTS b2b_usd_invoice_requests (
    invoice_request_id TEXT PRIMARY KEY,
    tenant_scope_id TEXT NOT NULL,
    work_email TEXT NOT NULL,
    email_domain TEXT NOT NULL,
    is_work_email INTEGER NOT NULL,
    company_name TEXT NOT NULL,
    tier_code TEXT NOT NULL,
    billing_rail TEXT NOT NULL,
    intent TEXT NOT NULL,
    partner_ref_code TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'requested',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_b2b_scenarios_tenant_created ON b2b_saved_scenarios(tenant_scope_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_b2b_leads_tenant_sweep ON b2b_stack_leads(tenant_scope_id, consent_verified, unsubscribed_at, lead_tier, last_cross_sell_stage)`,
  `CREATE INDEX IF NOT EXISTS idx_b2b_leads_verify_hash ON b2b_stack_leads(verify_token_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_b2b_invoice_requests_tenant_created ON b2b_usd_invoice_requests(tenant_scope_id, created_at DESC)`,
];

const initializedDbs = new WeakSet<D1Database>();
const initializingDbs = new WeakMap<D1Database, Promise<void>>();

async function ensureColumnIfMissing(
  db: D1Database,
  tableName: 'b2b_saved_scenarios' | 'b2b_stack_leads',
  columnName: string,
  columnDdl: string,
): Promise<void> {
  const tableInfo = await db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all<{ name?: string }>();
  const cols = tableInfo.results ?? [];
  if (cols.length === 0 || cols.some((col) => col.name === columnName)) {
    return;
  }
  try {
    await db.prepare(`ALTER TABLE ${tableName} ADD COLUMN ${columnDdl}`).run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!/duplicate column name/i.test(msg)) {
      throw err;
    }
  }
}

async function runSchemaBootstrap(db: D1Database): Promise<void> {
  for (const sql of DDL_STATEMENTS) {
    await db.prepare(sql).run();
  }
  await ensureColumnIfMissing(db, 'b2b_saved_scenarios', 'creator_ref_code', 'creator_ref_code TEXT');
  await ensureColumnIfMissing(
    db,
    'b2b_stack_leads',
    'watch_price_drift',
    'watch_price_drift INTEGER NOT NULL DEFAULT 1',
  );
  await ensureColumnIfMissing(
    db,
    'b2b_stack_leads',
    'notified_drift_keys_json',
    `notified_drift_keys_json TEXT NOT NULL DEFAULT '[]'`,
  );
  initializedDbs.add(db);
}

export async function ensureB2bStackVaultSchema(db: D1Database): Promise<void> {
  if (initializedDbs.has(db)) return;
  const inflight = initializingDbs.get(db);
  if (inflight) {
    await inflight;
    return;
  }
  const promise = runSchemaBootstrap(db).finally(() => {
    initializingDbs.delete(db);
  });
  initializingDbs.set(db, promise);
  await promise;
}
