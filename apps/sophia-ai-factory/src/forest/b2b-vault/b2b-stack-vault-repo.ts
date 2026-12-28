/**
 * Self-Bootstrapping D1 Repository for Owned B2B SaaS Stack Vault.
 *
 * Layer: forest/b2b-vault (imports seed & tree only)
 * @module forest/b2b-vault/b2b-stack-vault-repo
 */

import type { D1Database } from '@/seed/db/client';
import type { CuratedSaasNiche } from '@/tree/affiliate/offers/curated-saas-directory';
import type { RoiLeadTier, RoiUsageMode } from '@/tree/affiliate/geo-landing/geo-roi-calculator';
import type { GeoLocale } from '@/tree/affiliate/geo-landing/geo-affiliate-types';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  deriveLeadTierFromScore,
  type B2bTrafficChannel,
} from '@/tree/affiliate/b2b-vault';
import {
  ensureB2bStackVaultSchema,
  generateUrlSafeId,
  mapLeadRow,
  mapScenarioRow,
  mergeWatchedSlugs,
  parseNotifiedDriftKeys,
  parseWatchedSlugs,
  type B2bInvoiceBillingRail,
  type B2bInvoiceTierCode,
  type B2bSavedScenarioRecord,
  type B2bStackLeadRecord,
  type B2bUsdInvoiceRequestRecord,
  type RawLeadRow,
  type RawScenarioRow,
} from './b2b-stack-vault-schema';

export interface SaveB2bScenarioInput {
  readonly tenantScopeId?: string;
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
  readonly creatorRefCode?: string | null;
  readonly nowIso?: string;
}

export interface CreateB2bUsdInvoiceRequestInput {
  readonly tenantScopeId?: string;
  readonly workEmail: string;
  readonly emailDomain: string;
  readonly isWorkEmail: boolean;
  readonly companyName: string;
  readonly tierCode: B2bInvoiceTierCode;
  readonly billingRail: B2bInvoiceBillingRail;
  readonly intent?: string;
  readonly partnerRefCode?: string | null;
  readonly notes?: string | null;
  readonly nowIso?: string;
}

export interface UpsertB2bStackLeadInput {
  readonly tenantScopeId?: string;
  readonly email: string;
  readonly emailDomain: string;
  readonly isWorkEmail: boolean;
  readonly latestScenarioId: string | null;
  readonly primaryNiche: CuratedSaasNiche;
  readonly watchedSlug: string;
  readonly leadScore: number;
  readonly leadTier: RoiLeadTier;
  readonly firstTrafficChannel: B2bTrafficChannel;
  readonly creatorRefCode?: string | null;
  readonly verifyTokenHash: string | null;
  readonly watchPriceDrift?: boolean;
  readonly explicitReOptIn?: boolean;
  readonly nowIso?: string;
}

export interface AuthorizedB2bVaultReadScopeInput {
  readonly userRole?: string | null;
  readonly ownedTrackingCodes?: readonly string[];
  /**
   * Verified tenant/workspace ID resolved from an authenticated session or custom-domain
   * binding (never raw untrusted request input).
   */
  readonly customTenantScopeId?: string | null;
}

export type AuthorizedB2bVaultReadScope =
  | { readonly mode: 'admin_tenant_scope'; readonly tenantScopeId: string }
  | { readonly mode: 'creator_codes'; readonly creatorCodes: readonly string[] }
  | { readonly mode: 'deny_empty' };

const SAFE_CREATOR_REF_CODE_RE = /^[A-Za-z0-9_-]{4,32}$/;
const SAFE_CUSTOM_TENANT_SCOPE_RE = /^[A-Za-z0-9_-]{4,64}$/;

export function resolveAuthorizedB2bVaultReadScope(
  input: AuthorizedB2bVaultReadScopeInput,
): AuthorizedB2bVaultReadScope {
  const customScope = input.customTenantScopeId?.trim() ?? '';
  if (
    customScope &&
    SAFE_CUSTOM_TENANT_SCOPE_RE.test(customScope) &&
    customScope.toLowerCase() !== DEFAULT_OPERATOR_TENANT_SCOPE_ID.toLowerCase()
  ) {
    return { mode: 'admin_tenant_scope', tenantScopeId: customScope };
  }
  if (input.userRole === 'admin') {
    return { mode: 'admin_tenant_scope', tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID };
  }
  const seen = new Set<string>();
  const creatorCodes: string[] = [];
  for (const rawCode of input.ownedTrackingCodes ?? []) {
    const trimmed = rawCode.trim();
    if (SAFE_CREATOR_REF_CODE_RE.test(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      creatorCodes.push(trimmed);
    }
  }
  if (creatorCodes.length > 0) {
    return { mode: 'creator_codes', creatorCodes };
  }
  return { mode: 'deny_empty' };
}

export async function listAuthorizedB2bStackLeads(
  db: D1Database,
  scopeInput: AuthorizedB2bVaultReadScopeInput,
  limit = 20,
): Promise<readonly B2bStackLeadRecord[]> {
  const scope = resolveAuthorizedB2bVaultReadScope(scopeInput);
  if (scope.mode === 'deny_empty') return [];

  await ensureB2bStackVaultSchema(db);
  const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit)));

  if (scope.mode === 'admin_tenant_scope') {
    const { results } = await db
      .prepare(
        `SELECT * FROM b2b_stack_leads
         WHERE tenant_scope_id = ?
         ORDER BY updated_at DESC
         LIMIT ?`,
      )
      .bind(scope.tenantScopeId, safeLimit)
      .all<RawLeadRow>();
    return (results ?? []).map(mapLeadRow);
  }

  const boundedCodes = scope.creatorCodes.slice(0, 50);
  const placeholders = boundedCodes.map(() => '?').join(', ');
  const { results } = await db
    .prepare(
      `SELECT * FROM b2b_stack_leads
       WHERE creator_ref_code IN (${placeholders})
       ORDER BY updated_at DESC
       LIMIT ?`,
    )
    .bind(...boundedCodes, safeLimit)
    .all<RawLeadRow>();
  return (results ?? []).map(mapLeadRow);
}

export async function saveB2bScenario(
  db: D1Database,
  input: SaveB2bScenarioInput,
): Promise<B2bSavedScenarioRecord> {
  await ensureB2bStackVaultSchema(db);
  const scenarioId = generateUrlSafeId(16);
  const tenantScopeId = input.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const createdAt = input.nowIso ?? new Date().toISOString();
  const cleanSlug = input.slug.trim().toLowerCase();

  const creatorRefCode = input.creatorRefCode?.trim() || null;

  await db
    .prepare(
      `INSERT INTO b2b_saved_scenarios (
        scenario_id, tenant_scope_id, slug, mode, locale,
        monthly_units, team_seats, hourly_rate_cents, usage_mode,
        estimated_spend_cents, estimated_savings_cents, break_even_days,
        lead_score, lead_tier, creator_ref_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      scenarioId, tenantScopeId, cleanSlug, input.mode, input.locale,
      Math.trunc(input.monthlyUnits), Math.trunc(input.teamSeats), Math.trunc(input.hourlyRateCents),
      input.usageMode, Math.trunc(input.estimatedSpendCents), Math.trunc(input.estimatedSavingsCents),
      input.breakEvenDays === null ? null : Math.trunc(input.breakEvenDays),
      Math.trunc(input.leadScore), input.leadTier, creatorRefCode, createdAt,
    )
    .run();

  return {
    scenarioId, tenantScopeId, slug: cleanSlug, mode: input.mode, locale: input.locale,
    monthlyUnits: Math.trunc(input.monthlyUnits), teamSeats: Math.trunc(input.teamSeats),
    hourlyRateCents: Math.trunc(input.hourlyRateCents), usageMode: input.usageMode,
    estimatedSpendCents: Math.trunc(input.estimatedSpendCents),
    estimatedSavingsCents: Math.trunc(input.estimatedSavingsCents),
    breakEvenDays: input.breakEvenDays === null ? null : Math.trunc(input.breakEvenDays),
    leadScore: Math.trunc(input.leadScore), leadTier: input.leadTier, creatorRefCode, createdAt,
  };
}

export async function getB2bScenarioById(
  db: D1Database,
  scenarioId: string,
  tenantScopeId?: string,
): Promise<B2bSavedScenarioRecord | null> {
  await ensureB2bStackVaultSchema(db);
  const cleanId = scenarioId.trim();
  if (!cleanId) return null;

  const row = tenantScopeId
    ? await db
        .prepare(`SELECT * FROM b2b_saved_scenarios WHERE scenario_id = ? AND tenant_scope_id = ? LIMIT 1`)
        .bind(cleanId, tenantScopeId.trim())
        .first<RawScenarioRow>()
    : await db
        .prepare(`SELECT * FROM b2b_saved_scenarios WHERE scenario_id = ? LIMIT 1`)
        .bind(cleanId)
        .first<RawScenarioRow>();

  return row ? mapScenarioRow(row) : null;
}

function resolveWatchPriceDriftInt(
  watchPriceDrift: boolean | undefined,
  existing: RawLeadRow | null,
): number {
  if (typeof watchPriceDrift === 'boolean') {
    return watchPriceDrift ? 1 : 0;
  }
  if (existing?.watch_price_drift !== undefined) {
    return Number(existing.watch_price_drift) === 1 ? 1 : 0;
  }
  return 1;
}

function buildReOptInConflictClause(explicitReOptIn: boolean): string {
  if (!explicitReOptIn) {
    return `verify_token_hash = CASE
          WHEN b2b_stack_leads.consent_verified = 1 OR b2b_stack_leads.unsubscribed_at IS NOT NULL THEN NULL
          ELSE COALESCE(excluded.verify_token_hash, b2b_stack_leads.verify_token_hash)
        END,`;
  }
  return `consent_verified = CASE
          WHEN b2b_stack_leads.unsubscribed_at IS NOT NULL THEN 0
          ELSE b2b_stack_leads.consent_verified
        END,
        unsubscribed_at = NULL,
        verify_token_hash = CASE
          WHEN b2b_stack_leads.unsubscribed_at IS NOT NULL THEN excluded.verify_token_hash
          WHEN b2b_stack_leads.consent_verified = 1 THEN NULL
          ELSE COALESCE(excluded.verify_token_hash, b2b_stack_leads.verify_token_hash)
        END,`;
}

export async function upsertB2bStackLead(
  db: D1Database,
  input: UpsertB2bStackLeadInput,
): Promise<B2bStackLeadRecord> {
  await ensureB2bStackVaultSchema(db);
  const tenantScopeId = input.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const email = input.email.trim().toLowerCase();
  const nowIso = input.nowIso ?? new Date().toISOString();

  const existing = await db
    .prepare(`SELECT * FROM b2b_stack_leads WHERE tenant_scope_id = ? AND email = ? LIMIT 1`)
    .bind(tenantScopeId, email)
    .first<RawLeadRow>();

  const incomingSlugs = input.watchedSlug
    .split('-vs-')
    .flatMap((part) => (part === input.watchedSlug ? [input.watchedSlug] : [input.watchedSlug, part]));
  let mergedSlugs = existing ? parseWatchedSlugs(existing.watched_slugs_json) : [];
  for (const s of incomingSlugs) {
    mergedSlugs = mergeWatchedSlugs(mergedSlugs, s);
  }
  const bestScore = existing
    ? Math.max(Number(existing.lead_score), Math.trunc(input.leadScore))
    : Math.trunc(input.leadScore);
  const bestTier = deriveLeadTierFromScore(bestScore);
  const leadId = existing?.lead_id ?? `lead_${generateUrlSafeId(16)}`;
  const explicitReOptIn = Boolean(input.explicitReOptIn);
  const watchPriceDriftInt = resolveWatchPriceDriftInt(input.watchPriceDrift, existing);
  const reOptInUpdateSql = buildReOptInConflictClause(explicitReOptIn);

  await db
    .prepare(
      `INSERT INTO b2b_stack_leads (
        lead_id, tenant_scope_id, email, email_domain, is_work_email,
        latest_scenario_id, primary_niche, watched_slugs_json,
        lead_score, lead_tier, first_traffic_channel, creator_ref_code,
        consent_verified, verify_token_hash, unsubscribed_at,
        last_cross_sell_stage, watch_price_drift, notified_drift_keys_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, 0, ?, '[]', ?, ?)
      ON CONFLICT(tenant_scope_id, email) DO UPDATE SET
        latest_scenario_id = COALESCE(excluded.latest_scenario_id, b2b_stack_leads.latest_scenario_id),
        watched_slugs_json = excluded.watched_slugs_json,
        creator_ref_code = COALESCE(b2b_stack_leads.creator_ref_code, excluded.creator_ref_code),
        lead_score = MAX(b2b_stack_leads.lead_score, excluded.lead_score),
        lead_tier = CASE
          WHEN MAX(b2b_stack_leads.lead_score, excluded.lead_score) >= 65 THEN 'tier_a_whale'
          WHEN MAX(b2b_stack_leads.lead_score, excluded.lead_score) >= 35 THEN 'tier_b_pro'
          ELSE 'tier_c_hobby'
        END,
        ${reOptInUpdateSql}
        watch_price_drift = excluded.watch_price_drift,
        updated_at = excluded.updated_at`,
    )
    .bind(
      leadId, tenantScopeId, email, input.emailDomain.trim().toLowerCase(),
      input.isWorkEmail ? 1 : 0, input.latestScenarioId, input.primaryNiche,
      JSON.stringify(mergedSlugs), bestScore, bestTier, input.firstTrafficChannel,
      input.creatorRefCode ?? null, input.verifyTokenHash, watchPriceDriftInt, nowIso, nowIso,
    )
    .run();

  const saved = await db
    .prepare(`SELECT * FROM b2b_stack_leads WHERE tenant_scope_id = ? AND email = ? LIMIT 1`)
    .bind(tenantScopeId, email)
    .first<RawLeadRow>();

  if (!saved) throw new Error('Failed to load upserted b2b_stack_leads record');
  return mapLeadRow(saved);
}

export async function verifyB2bLeadByTokenHash(
  db: D1Database,
  tokenHash: string,
  nowIso?: string,
): Promise<B2bStackLeadRecord | null> {
  await ensureB2bStackVaultSchema(db);
  const cleanHash = tokenHash.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanHash)) return null;

  const existing = await db
    .prepare(`SELECT * FROM b2b_stack_leads WHERE verify_token_hash = ? LIMIT 1`)
    .bind(cleanHash)
    .first<RawLeadRow>();
  if (!existing) return null;

  const updatedAt = nowIso ?? new Date().toISOString();
  await db
    .prepare(
      `UPDATE b2b_stack_leads
       SET consent_verified = 1, verify_token_hash = NULL, updated_at = ?
       WHERE lead_id = ? AND tenant_scope_id = ?`,
    )
    .bind(updatedAt, existing.lead_id, existing.tenant_scope_id)
    .run();

  return mapLeadRow({ ...existing, consent_verified: 1, verify_token_hash: null, updated_at: updatedAt });
}

export async function unsubscribeB2bLead(
  db: D1Database,
  leadId: string,
  tenantScopeId: string,
  nowIso?: string,
): Promise<boolean> {
  await ensureB2bStackVaultSchema(db);
  const ts = nowIso ?? new Date().toISOString();
  const res = await db
    .prepare(
      `UPDATE b2b_stack_leads
       SET unsubscribed_at = COALESCE(unsubscribed_at, ?), updated_at = ?
       WHERE lead_id = ? AND tenant_scope_id = ?`,
    )
    .bind(ts, ts, leadId.trim(), tenantScopeId.trim())
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function listEligibleCrossSellLeads(
  db: D1Database,
  tenantScopeId: string,
  limit = 100,
): Promise<readonly B2bStackLeadRecord[]> {
  await ensureB2bStackVaultSchema(db);
  const { results } = await db
    .prepare(
      `SELECT * FROM b2b_stack_leads
       WHERE tenant_scope_id = ?
         AND consent_verified = 1
         AND unsubscribed_at IS NULL
         AND lead_tier IN ('tier_a_whale', 'tier_b_pro')
         AND last_cross_sell_stage < 3
       ORDER BY created_at ASC
       LIMIT ?`,
    )
    .bind(tenantScopeId.trim(), Math.max(1, Math.min(500, Math.trunc(limit))))
    .all<RawLeadRow>();

  return (results ?? []).map(mapLeadRow);
}

export async function advanceLeadCrossSellStage(
  db: D1Database,
  leadId: string,
  tenantScopeId: string,
  nextStage: 1 | 2 | 3,
  nowIso: string,
): Promise<boolean> {
  const res = await db
    .prepare(
      `UPDATE b2b_stack_leads
       SET last_cross_sell_stage = ?, updated_at = ?
       WHERE lead_id = ? AND tenant_scope_id = ? AND unsubscribed_at IS NULL AND last_cross_sell_stage = ?`,
    )
    .bind(nextStage, nowIso, leadId.trim(), tenantScopeId.trim(), nextStage - 1)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function listVerifiedPriceDriftWatchdogLeads(
  db: D1Database,
  tenantScopeId: string,
  limit = 100,
): Promise<readonly B2bStackLeadRecord[]> {
  await ensureB2bStackVaultSchema(db);
  const { results } = await db
    .prepare(
      `SELECT * FROM b2b_stack_leads
       WHERE tenant_scope_id = ?
         AND consent_verified = 1
         AND unsubscribed_at IS NULL
         AND watch_price_drift = 1
       ORDER BY created_at ASC
       LIMIT ?`,
    )
    .bind(tenantScopeId.trim(), Math.max(1, Math.min(500, Math.trunc(limit))))
    .all<RawLeadRow>();

  return (results ?? []).map(mapLeadRow);
}

export async function appendNotifiedDriftKeysToLead(
  db: D1Database,
  leadId: string,
  tenantScopeId: string,
  dedupeKeys: readonly string[],
  nowIso: string,
): Promise<boolean> {
  await ensureB2bStackVaultSchema(db);
  const cleanKeys = dedupeKeys.map((k) => k.trim()).filter(Boolean);
  if (cleanKeys.length === 0) return false;

  const row = await db
    .prepare(
      `SELECT notified_drift_keys_json FROM b2b_stack_leads
       WHERE lead_id = ? AND tenant_scope_id = ? AND unsubscribed_at IS NULL
       LIMIT 1`,
    )
    .bind(leadId.trim(), tenantScopeId.trim())
    .first<{ notified_drift_keys_json?: string }>();
  if (!row) return false;

  const previousJson = row.notified_drift_keys_json ?? '[]';
  const existing = parseNotifiedDriftKeys(previousJson);
  const existingSet = new Set(existing);
  const newKeys = cleanKeys.filter((k) => !existingSet.has(k));
  if (newKeys.length === 0) return false;

  const nextKeys = [...existing, ...newKeys].slice(-200);
  const res = await db
    .prepare(
      `UPDATE b2b_stack_leads
       SET notified_drift_keys_json = ?, updated_at = ?
       WHERE lead_id = ?
         AND tenant_scope_id = ?
         AND unsubscribed_at IS NULL
         AND COALESCE(notified_drift_keys_json, '[]') = ?`,
    )
    .bind(JSON.stringify(nextKeys), nowIso, leadId.trim(), tenantScopeId.trim(), previousJson)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function appendNotifiedDriftKeyToLead(
  db: D1Database,
  leadId: string,
  tenantScopeId: string,
  dedupeKey: string,
  nowIso: string,
): Promise<boolean> {
  return appendNotifiedDriftKeysToLead(db, leadId, tenantScopeId, [dedupeKey], nowIso);
}

export async function removeNotifiedDriftKeysFromLead(
  db: D1Database,
  leadId: string,
  tenantScopeId: string,
  dedupeKeys: readonly string[],
  nowIso: string,
): Promise<boolean> {
  await ensureB2bStackVaultSchema(db);
  const removeSet = new Set(dedupeKeys.map((k) => k.trim()).filter(Boolean));
  if (removeSet.size === 0) return false;

  const row = await db
    .prepare(
      `SELECT notified_drift_keys_json FROM b2b_stack_leads
       WHERE lead_id = ? AND tenant_scope_id = ?
       LIMIT 1`,
    )
    .bind(leadId.trim(), tenantScopeId.trim())
    .first<{ notified_drift_keys_json?: string }>();
  if (!row) return false;

  const previousJson = row.notified_drift_keys_json ?? '[]';
  const existing = parseNotifiedDriftKeys(previousJson);
  const nextKeys = existing.filter((k) => !removeSet.has(k));
  if (nextKeys.length === existing.length) return false;

  const res = await db
    .prepare(
      `UPDATE b2b_stack_leads
       SET notified_drift_keys_json = ?, updated_at = ?
       WHERE lead_id = ?
         AND tenant_scope_id = ?
         AND COALESCE(notified_drift_keys_json, '[]') = ?`,
    )
    .bind(JSON.stringify(nextKeys), nowIso, leadId.trim(), tenantScopeId.trim(), previousJson)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function createB2bUsdInvoiceRequest(
  db: D1Database,
  input: CreateB2bUsdInvoiceRequestInput,
): Promise<B2bUsdInvoiceRequestRecord> {
  await ensureB2bStackVaultSchema(db);
  const invoiceRequestId = `inv_${generateUrlSafeId(16)}`;
  const tenantScopeId = input.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const workEmail = input.workEmail.trim().toLowerCase();
  const emailDomain = input.emailDomain.trim().toLowerCase();
  const companyName = input.companyName.trim();
  const intent = input.intent?.trim() || 'b2b-usd-invoice';
  const partnerRefCode = input.partnerRefCode?.trim() || null;
  const notes = input.notes?.trim() || null;
  const createdAt = input.nowIso ?? new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO b2b_usd_invoice_requests (
        invoice_request_id, tenant_scope_id, work_email, email_domain, is_work_email,
        company_name, tier_code, billing_rail, intent, partner_ref_code, notes,
        status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?)`,
    )
    .bind(
      invoiceRequestId,
      tenantScopeId,
      workEmail,
      emailDomain,
      input.isWorkEmail ? 1 : 0,
      companyName,
      input.tierCode,
      input.billingRail,
      intent,
      partnerRefCode,
      notes,
      createdAt,
    )
    .run();

  return {
    invoiceRequestId,
    tenantScopeId,
    workEmail,
    emailDomain,
    isWorkEmail: input.isWorkEmail,
    companyName,
    tierCode: input.tierCode,
    billingRail: input.billingRail,
    intent,
    partnerRefCode,
    notes,
    status: 'requested',
    createdAt,
  };
}
