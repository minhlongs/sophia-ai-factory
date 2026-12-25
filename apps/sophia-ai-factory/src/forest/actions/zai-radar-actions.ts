/**
 * Server Actions for Multi-Tenant BYOK ZAi SaaS Deal Radar & Tenant CRM
 *
 * Layer: forest/actions
 * @module forest/actions/zai-radar-actions
 */

'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { getD1, type D1Database } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import type { Tier } from '@/seed/types';
import {
  recordFailure,
  recordSuccess,
  shouldAllowRequest,
} from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  assertSafePublicHttpsUrl,
  isSafePublicHttpsUrl,
} from '@/seed/security/public-url-ssrf-guard';
import { FailureKind } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { buildRtkLlmRequestBudget } from '@/tree/video/fal-rtk';
import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  DIRECT_BRAND_SAAS_NETWORKS,
  ZAI_MASTER_347_COHORT_COUNTS,
  ZAI_SAFETY_SHIELD_CEILING_PCT,
  ZAI_VERIFIED_DEALS,
  detectNetworkAndFingerprint,
  dismissTenantZaiDomain,
  findMaster347CatalogItem,
  findVerifiedZaiDeal,
  getCachedZaiDomainProbe,
  getHydratedMaster347Catalog,
  isBlockedIntermediaryMarketplace,
  listTenantDismissedZaiDomains,
  listTenantZaiCrmEntries,
  normalizeSaasDomainInput,
  probeSaasDomainEdgeSafe,
  reauditMasterCatalogDomain,
  restoreTenantDismissedZaiDomain,
  setCachedZaiDomainProbe,
  toZaiRadarDealFromMasterItem,
  upsertTenantZaiCrmEntry,
  type ZaiMaster347CatalogItem,
  type ZaiMasterAuditBucket,
  type ZaiPolicyChangeHistoryEvent,
  type ZaiRadarDeal,
  type ZaiTenantCrmEntry,
} from '@/tree/affiliate/zai-radar';
import {
  loadWorkspaceEmpiricalEpcByDomain,
  resolveEmpiricalStatsForDomain,
  type WorkspaceDomainEmpiricalStats,
} from './zai-empirical-epc-overlay';

export interface ZaiActionResponse<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
  readonly code?: string;
}

export type ZaiRadarDealWithEmpirical = ZaiRadarDeal & {
  readonly empiricalStats?: WorkspaceDomainEmpiricalStats;
};

export type ZaiTenantCrmEntryWithEmpirical = Omit<ZaiTenantCrmEntry, 'deal'> & {
  readonly deal: ZaiRadarDealWithEmpirical;
};

export type MasterVault347Payload =
  | {
      readonly unlocked: true;
      readonly userTier: Tier;
      readonly totalAudited: 347;
      readonly cohortCounts: typeof ZAI_MASTER_347_COHORT_COUNTS;
      readonly bucketCounts: Readonly<Record<ZaiMasterAuditBucket, number>>;
      readonly items: readonly ZaiMaster347CatalogItem[];
      readonly policyHistory: readonly ZaiPolicyChangeHistoryEvent[];
      readonly lastSweepAtIso: string | null;
    }
  | {
      readonly unlocked: false;
      readonly userTier: Tier;
      readonly totalAudited: 347;
    };

export interface ZaiRadarCatalogData {
  readonly verifiedDeals: readonly ZaiRadarDealWithEmpirical[];
  readonly tenantCrmEntries: readonly ZaiTenantCrmEntryWithEmpirical[];
  readonly hasByokLlmKey: boolean;
  readonly workspaceEmpiricalByDomain?: Record<string, WorkspaceDomainEmpiricalStats>;
  readonly dismissedDomains?: readonly string[];
  readonly masterVault347?: MasterVault347Payload;
}

export interface ZaiReauditMasterDealOutput {
  readonly updatedItem: ZaiMaster347CatalogItem;
  readonly changed: boolean;
  readonly newEvent: ZaiPolicyChangeHistoryEvent | null;
  readonly policyHistoryForDomain: readonly ZaiPolicyChangeHistoryEvent[];
}

export interface ZaiProbeOutput {
  readonly deal: ZaiRadarDeal;
  readonly cacheHit: boolean;
  readonly usedByokLlm: boolean;
}

export interface ZaiSaveCrmOutput {
  readonly entry: ZaiTenantCrmEntry;
  readonly tenantCrmEntries: readonly ZaiTenantCrmEntry[];
}

const ProbeInputSchema = z.object({
  url: z.string().trim().min(3).max(2048),
  locale: z.enum(['vi', 'en']).optional(),
});

const SafePublicHttpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafePublicHttpsUrl, 'Must be a safe public https:// URL');

const SafeLandingPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (val) => {
      if (/^https?:\/\//i.test(val)) return isSafePublicHttpsUrl(val);
      if (/[\x00-\x1f\x7f]/.test(val)) return false;
      return val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\');
    },
    'Must be a safe relative path or public https:// URL',
  );

const EvidenceHookPackSchema = z.object({
  priceSwitchVi: z.string().max(500),
  priceSwitchEn: z.string().max(500),
  workflowProofVi: z.string().max(500),
  workflowProofEn: z.string().max(500),
  zeroRiskTrialVi: z.string().max(500),
  zeroRiskTrialEn: z.string().max(500),
});

const EmpiricalStatsSchema = z.object({
  clicks: z.number().int().min(0),
  conversions: z.number().int().min(0),
  revenueUsd: z.number().min(0),
  epcUsd: z.number().min(0),
  autoPauseRecommended: z.boolean(),
});

const SafetyShieldReportSchema = z.object({
  shieldCeilingPct: z.literal(ZAI_SAFETY_SHIELD_CEILING_PCT),
  shieldScorePct: z.number().min(0).max(ZAI_SAFETY_SHIELD_CEILING_PCT),
  signupUrlProbed: SafePublicHttpsUrlSchema.nullable(),
  signupTrackingIntact: z.boolean(),
  firstPartyRootCookieDetected: z.boolean(),
  effectiveIosCookieDays: z.number().int().min(0).max(3650),
  oauthReferralDropRisk: z.boolean(),
  partnerBoundCouponProtected: z.boolean(),
  predatoryClausesDetected: z.array(z.string().trim().min(1).max(160)).max(20),
  vendorLivenessVerified: z.boolean(),
  tosBehindAuthWall: z.boolean(),
});

const ALL_ZAI_NETWORKS = [
  ...DIRECT_BRAND_SAAS_NETWORKS,
  ...BLOCKED_INTERMEDIARY_NETWORKS,
] as const;

const CustomDealSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  brandName: z.string().trim().min(1).max(120),
  domain: z.string().trim().min(3).max(255),
  productUrl: SafePublicHttpsUrlSchema,
  programUrl: SafePublicHttpsUrlSchema,
  network: z.enum(ALL_ZAI_NETWORKS),
  fingerprintState: z.enum([
    'confirmed_active_integration',
    'currently_detected',
    'detected_historically',
    'unknown',
  ]),
  commissionTerms: z.string().trim().min(1).max(300),
  commissionRatePct: z.number().min(0).max(100),
  recurringMonths: z.number().int().min(1).max(120),
  productPriceUsd: z.number().min(0).max(100_000),
  estimatedCommissionUsd: z.number().min(0).max(100_000),
  cookieDays: z.number().int().min(0).max(3650),
  freeTrialDays: z.number().int().min(0).max(365),
  evBearUsd: z.number().min(0),
  evBaseUsd: z.number().min(0),
  evBullUsd: z.number().min(0),
  weightedScore: z.number().min(0).max(100),
  decision: z.enum(['PRIORITY', 'TEST', 'RESEARCH', 'REJECT']),
  hardRejectReason: z.string().nullable(),
  evidenceUrl: SafePublicHttpsUrlSchema,
  evidenceCapturedAtIso: z.string().trim().min(4).max(64),
  recommendedVanityCoupon: z.string().trim().min(1).max(64),
  hookAngleVi: z.string().trim().min(1).max(500),
  hookAngleEn: z.string().trim().min(1).max(500),
  termsEstimated: z.boolean().optional(),
  recommendedLandingPath: SafeLandingPathSchema.optional(),
  matchedSignatures: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  breakEvenViews4Beat: z.number().min(0).optional(),
  recommendedProbeTier: z
    .enum(['tier0_browser_flow_free', 'tier1_fal_4beat', 'tier2_motion_pro_after_proof'])
    .optional(),
  hookPack: EvidenceHookPackSchema.optional(),
  empiricalStats: EmpiricalStatsSchema.optional(),
  settlementModel: z
    .enum(['brand_direct_to_creator', 'intermediary_marketplace_blocked'])
    .optional(),
  payoutCustodyMode: z.enum(['reconciliation_only_self_withdraw_on_saas']).optional(),
  directWithdrawalPortalUrl: SafePublicHttpsUrlSchema.optional(),
  safetyShield: SafetyShieldReportSchema.optional(),
});

const SaveDealInputSchema = z.object({
  dealSlugOrDomain: z.string().trim().min(1).max(255),
  customDeal: CustomDealSchema.optional(),
  approveForCampaign: z.boolean().optional(),
});

const DismissDealInputSchema = z.object({
  domainOrSlug: z.string().trim().min(1).max(255),
  removeFromCrm: z.boolean().optional(),
});

const RestoreDealsInputSchema = z
  .object({
    domainOrSlug: z.string().trim().min(1).max(255).optional(),
  })
  .optional();

const ReauditMasterDealInputSchema = z.object({
  domainOrSlug: z.string().trim().min(1).max(255),
});

const BYOK_LLM_TIMEOUT_MS = 4500;
const EDGE_WORKER_TIMEOUT_MS = 4000;

async function resolveAuthenticatedTenant(): Promise<
  | { ok: true; userId: string; tenantId: string; db: D1Database | null }
  | { ok: false; response: ZaiActionResponse<never> }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, response: { success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' } };
  }
  const db = await getD1();
  let tenantId = user.id;
  if (db) {
    try {
      const orgId = await resolveOrgId(user.id, db);
      if (orgId) tenantId = orgId;
    } catch {
      tenantId = user.id;
    }
  }
  return { ok: true, userId: user.id, tenantId, db };
}

type ByokLlmProvider = 'openrouter' | 'anthropic' | 'fal-ai';

const FAL_ANY_LLM_SYSTEM_PROMPT =
  'Output strict JSON {"hookAngleVi":"...","hookAngleEn":"..."} only. No markdown, no fake stats.';

async function resolveUserByokLlm(
  userId: string,
  tenantId: string,
): Promise<{ provider: ByokLlmProvider; key: string } | null> {
  const openrouter = await lookupUserApiKey(userId, 'openrouter', tenantId);
  if (openrouter.status === 'FOUND' && openrouter.key) {
    return { provider: 'openrouter', key: openrouter.key };
  }
  const anthropic = await lookupUserApiKey(userId, 'anthropic', tenantId);
  if (anthropic.status === 'FOUND' && anthropic.key) {
    return { provider: 'anthropic', key: anthropic.key };
  }
  const falAi = await lookupUserApiKey(userId, 'fal-ai', tenantId);
  if (falAi.status === 'FOUND' && falAi.key) {
    return { provider: 'fal-ai', key: falAi.key };
  }
  return null;
}

function classifyHttpFailure(status: number): FailureKind {
  if (status === 401 || status === 403) return FailureKind.AUTH_FAILURE;
  if (status === 429) return FailureKind.RATE_LIMIT;
  return FailureKind.SERVER_ERROR;
}

function parseRefinedHookJson(rawText: string): { hookAngleVi: string; hookAngleEn: string } | null {
  const match = /\{[\s\S]*\}/.exec(rawText);
  if (!match) return null;
  let parsed: { hookAngleVi?: unknown; hookAngleEn?: unknown };
  try {
    parsed = JSON.parse(match[0]) as { hookAngleVi?: unknown; hookAngleEn?: unknown };
  } catch {
    return null;
  }
  if (typeof parsed.hookAngleVi !== 'string' || typeof parsed.hookAngleEn !== 'string') return null;
  const vi = parsed.hookAngleVi.trim().slice(0, 240);
  const en = parsed.hookAngleEn.trim().slice(0, 240);
  return vi.length >= 10 && en.length >= 10 ? { hookAngleVi: vi, hookAngleEn: en } : null;
}

function buildByokLlmRequest(
  byok: { provider: ByokLlmProvider; key: string },
  prompt: string,
  maxTokens: number,
  temperature: number,
): { endpoint: string; headers: Record<string, string>; body: string } {
  if (byok.provider === 'fal-ai') {
    return {
      endpoint: 'https://fal.run/fal-ai/any-llm',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${byok.key}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        prompt,
        system_prompt: FAL_ANY_LLM_SYSTEM_PROMPT,
        temperature,
        max_tokens: maxTokens,
      }),
    };
  }

  if (byok.provider === 'openrouter') {
    return {
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${byok.key}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    };
  }

  return {
    endpoint: 'https://api.anthropic.com/v1/messages',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': byok.key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-latest',
      temperature,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
  };
}

async function refineHooksWithByokLlm(params: {
  readonly byok: { provider: ByokLlmProvider; key: string };
  readonly tenantId: string;
  readonly deal: ZaiRadarDeal;
  readonly excerpt: string;
}): Promise<{ hookAngleVi: string; hookAngleEn: string } | null> {
  if (!shouldAllowRequest(params.byok.provider, params.tenantId)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BYOK_LLM_TIMEOUT_MS);
  const rawPrompt = [
    `Brand: ${params.deal.brandName} (${params.deal.domain})`,
    `Commission: ${params.deal.commissionTerms}`,
    `Excerpt: ${params.excerpt.slice(0, 600)}`,
    'Return strict JSON {"hookAngleVi":"...","hookAngleEn":"..."} with 1 concrete UGC hook per language grounded strictly in the excerpt.',
  ].join('\n');
  const rtkBudget = buildRtkLlmRequestBudget(rawPrompt, { maxTokens: 180, temperature: 0.25 });

  try {
    const req = buildByokLlmRequest(
      params.byok,
      rtkBudget.prompt,
      Math.min(rtkBudget.maxTokens, 180),
      rtkBudget.temperature,
    );

    const res = await fetchRejectRedirects(req.endpoint, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      signal: controller.signal,
    });
    if (!res.ok) {
      recordFailure(params.byok.provider, classifyHttpFailure(res.status), params.tenantId);
      return null;
    }
    recordSuccess(params.byok.provider, params.tenantId);
    const json = (await res.json()) as {
      output?: unknown;
      choices?: Array<{ message?: { content?: string } }>;
      content?: Array<{ text?: string }>;
    };
    const rawText =
      params.byok.provider === 'fal-ai'
        ? typeof json.output === 'string'
          ? json.output
          : (json.choices?.[0]?.message?.content ?? '')
        : params.byok.provider === 'openrouter'
          ? (json.choices?.[0]?.message?.content ?? '')
          : (json.content?.[0]?.text ?? '');
    return parseRefinedHookJson(rawText);
  } catch {
    recordFailure(params.byok.provider, FailureKind.SERVER_ERROR, params.tenantId);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function detectIntermediaryNetworkFromDeal(deal: ZaiRadarDeal): string | null {
  if (isBlockedIntermediaryMarketplace(deal.network)) return deal.network;
  if (deal.settlementModel === 'intermediary_marketplace_blocked') return deal.network;
  const urlBlob = [deal.programUrl, deal.evidenceUrl, deal.directWithdrawalPortalUrl ?? ''].join('\n');
  const detected = detectNetworkAndFingerprint(urlBlob);
  return isBlockedIntermediaryMarketplace(detected.network) ? detected.network : null;
}

function enforceDirectBrandSettlement(deal: ZaiRadarDeal): ZaiRadarDeal {
  const blockedNetwork = detectIntermediaryNetworkFromDeal(deal);
  if (blockedNetwork) {
    const { directWithdrawalPortalUrl: _drop, ...rest } = deal;
    return {
      ...rest,
      network: isBlockedIntermediaryMarketplace(deal.network)
        ? deal.network
        : (blockedNetwork as ZaiRadarDeal['network']),
      decision: 'REJECT',
      weightedScore: 15,
      hardRejectReason: `INTERMEDIARY_MARKETPLACE_BLOCKED:${blockedNetwork}`,
      settlementModel: 'intermediary_marketplace_blocked',
      payoutCustodyMode: 'reconciliation_only_self_withdraw_on_saas',
      recommendedProbeTier: 'tier0_browser_flow_free',
    };
  }
  return {
    ...deal,
    settlementModel: deal.settlementModel ?? 'brand_direct_to_creator',
    payoutCustodyMode: 'reconciliation_only_self_withdraw_on_saas',
    directWithdrawalPortalUrl: deal.directWithdrawalPortalUrl ?? deal.programUrl,
  };
}

async function tryEdgeWorkerDelegate(origin: string): Promise<ZaiRadarDeal | null> {
  const workerBase = process.env.ZAI_EDGE_WORKER_URL?.trim();
  if (!workerBase) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EDGE_WORKER_TIMEOUT_MS);
  try {
    const endpoint = new URL('/api/probe', workerBase);
    assertSafePublicHttpsUrl(endpoint.toString());
    const res = await fetchRejectRedirects(endpoint.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: origin }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { deal?: unknown };
    const validated = CustomDealSchema.safeParse(payload.deal);
    return validated.success ? enforceDirectBrandSettlement(validated.data) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function attachEmpiricalStats(
  deal: ZaiRadarDealWithEmpirical,
  empiricalByDomain: ReadonlyMap<string, WorkspaceDomainEmpiricalStats>,
): ZaiRadarDealWithEmpirical {
  const { empiricalStats: _stale, ...baseDeal } = deal;
  const stats = resolveEmpiricalStatsForDomain(empiricalByDomain, baseDeal.domain);
  if (!stats || (stats.clicks === 0 && stats.conversions === 0)) return baseDeal;
  return { ...baseDeal, empiricalStats: stats };
}

export async function listZaiRadarCatalogAction(): Promise<ZaiActionResponse<ZaiRadarCatalogData>> {
  try {
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;
    const [tenantCrmEntries, byok, empiricalByDomain, dismissedDomains, userTier] =
      await Promise.all([
        listTenantZaiCrmEntries(auth.db, auth.tenantId),
        resolveUserByokLlm(auth.userId, auth.tenantId),
        loadWorkspaceEmpiricalEpcByDomain(auth.db, auth.tenantId),
        listTenantDismissedZaiDomains(auth.db, auth.tenantId),
        getUserTier(auth.userId),
      ]);
    const verifiedDeals = ZAI_VERIFIED_DEALS.map((deal) =>
      attachEmpiricalStats(deal, empiricalByDomain),
    );
    const enrichedCrmEntries: ZaiTenantCrmEntryWithEmpirical[] = tenantCrmEntries.map((entry) => ({
      ...entry,
      deal: attachEmpiricalStats(entry.deal, empiricalByDomain),
    }));

    let masterVault347: MasterVault347Payload;
    if (userTier === 'MASTER') {
      const hydrated = await getHydratedMaster347Catalog(auth.db);
      masterVault347 = {
        unlocked: true,
        userTier,
        totalAudited: 347,
        cohortCounts: ZAI_MASTER_347_COHORT_COUNTS,
        bucketCounts: hydrated.bucketCounts,
        items: hydrated.items,
        policyHistory: hydrated.policyHistory,
        lastSweepAtIso: hydrated.lastSweepAtIso,
      };
    } else {
      masterVault347 = {
        unlocked: false,
        userTier,
        totalAudited: 347,
      };
    }

    return {
      success: true,
      data: {
        verifiedDeals,
        tenantCrmEntries: enrichedCrmEntries,
        hasByokLlmKey: byok !== null,
        workspaceEmpiricalByDomain: Object.fromEntries(empiricalByDomain),
        dismissedDomains,
        masterVault347,
      },
    };
  } catch (err: unknown) {
    logger.error('listZaiRadarCatalogAction failed', { error: toError(err).message });
    return { success: false, error: 'Failed to load ZAi Deal Radar catalog', code: 'INTERNAL_ERROR' };
  }
}

function isValidCachedZaiDeal(cached: ZaiRadarDeal | null): cached is ZaiRadarDeal {
  if (!cached || !cached.settlementModel) return false;
  return !(isBlockedIntermediaryMarketplace(cached.network) && cached.decision !== 'REJECT');
}

export async function probeSaasDomainWithByokAction(input: {
  url: string;
  locale?: 'vi' | 'en';
}): Promise<ZaiActionResponse<ZaiProbeOutput>> {
  try {
    const parsed = ProbeInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'Please provide a valid SaaS URL or domain.', code: 'ZAI_INVALID_URL' };
    }
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;

    const normalized = normalizeSaasDomainInput(parsed.data.url);
    if (!normalized.ok) {
      return { success: false, error: normalized.message, code: normalized.code };
    }

    const cached = await getCachedZaiDomainProbe(auth.db, normalized.domain);
    if (isValidCachedZaiDeal(cached)) {
      return { success: true, data: { deal: cached, cacheHit: true, usedByokLlm: false } };
    }

    const delegated = await tryEdgeWorkerDelegate(normalized.origin);
    let deal: ZaiRadarDeal;
    let excerpt = '';
    if (delegated) {
      deal = delegated;
    } else {
      const probe = await probeSaasDomainEdgeSafe(normalized.origin);
      if (!probe.ok) {
        return { success: false, error: probe.message, code: probe.code };
      }
      deal = probe.deal;
      excerpt = probe.excerpt;
    }

    // Write ONLY deterministic probe to shared 7-day D1 cache before tenant-specific BYOK refinement
    await setCachedZaiDomainProbe(auth.db, normalized.domain, deal);

    let usedByokLlm = false;
    const byok = await resolveUserByokLlm(auth.userId, auth.tenantId);
    if (byok && excerpt) {
      const refined = await refineHooksWithByokLlm({
        byok,
        tenantId: auth.tenantId,
        deal,
        excerpt,
      });
      if (refined) {
        deal = { ...deal, hookAngleVi: refined.hookAngleVi, hookAngleEn: refined.hookAngleEn };
        usedByokLlm = true;
      }
    }

    return { success: true, data: { deal, cacheHit: false, usedByokLlm } };
  } catch (err: unknown) {
    logger.error('probeSaasDomainWithByokAction failed', { error: toError(err).message });
    return { success: false, error: 'Unable to probe SaaS domain right now.', code: 'ZAI_FETCH_FAILED' };
  }
}

async function resolveDealForSave(params: {
  readonly db: D1Database;
  readonly userId: string;
  readonly dealSlugOrDomain: string;
  readonly customDeal?: ZaiRadarDealWithEmpirical;
}): Promise<ZaiRadarDealWithEmpirical | undefined> {
  const fromIndexOrCache =
    findVerifiedZaiDeal(params.dealSlugOrDomain) ??
    (await getCachedZaiDomainProbe(params.db, params.dealSlugOrDomain)) ??
    params.customDeal;
  if (fromIndexOrCache) return fromIndexOrCache;
  if ((await getUserTier(params.userId)) !== 'MASTER') return undefined;
  const masterItem = findMaster347CatalogItem(params.dealSlugOrDomain);
  return masterItem ? toZaiRadarDealFromMasterItem(masterItem) : undefined;
}

export async function saveTenantZaiDealAction(input: {
  dealSlugOrDomain: string;
  customDeal?: ZaiRadarDealWithEmpirical;
  approveForCampaign?: boolean;
}): Promise<ZaiActionResponse<ZaiSaveCrmOutput>> {
  try {
    const parsed = SaveDealInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'Invalid deal payload.', code: 'VALIDATION_ERROR' };
    }
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;
    if (!auth.db) {
      return { success: false, error: 'Workspace database unavailable.', code: 'STORE_UNAVAILABLE' };
    }

    const rawDeal = await resolveDealForSave({
      db: auth.db,
      userId: auth.userId,
      dealSlugOrDomain: parsed.data.dealSlugOrDomain,
      customDeal: parsed.data.customDeal,
    });

    if (!rawDeal) {
      return { success: false, error: 'Deal not found in verified index or probe cache.', code: 'NOT_FOUND' };
    }

    const { empiricalStats: _clientSupplied, ...deal } = rawDeal;

    const nowIso = new Date().toISOString();
    const approve = parsed.data.approveForCampaign === true;
    const blockedNetwork = detectIntermediaryNetworkFromDeal(deal);
    if (approve && (deal.decision === 'REJECT' || blockedNetwork !== null)) {
      return {
        success: false,
        code: 'ZAI_INTERMEDIARY_BLOCKED',
        error: blockedNetwork
          ? `Blocked intermediary marketplace (${blockedNetwork}). ZAi only approves direct-brand SaaS programs with self-withdrawal.`
          : `Rejected deal (${deal.hardRejectReason ?? 'REJECT'}) cannot be approved for campaigns.`,
      };
    }
    const entry: ZaiTenantCrmEntry = {
      deal,
      status: approve ? 'approved_for_campaign' : 'saved',
      savedAtIso: nowIso,
      ...(approve ? { humanApprovedAtIso: nowIso, humanApprovedByUserId: auth.userId } : {}),
    };

    const tenantCrmEntries = await upsertTenantZaiCrmEntry(auth.db, auth.tenantId, entry);
    await restoreTenantDismissedZaiDomain(auth.db, auth.tenantId, deal.domain).catch(() => undefined);
    return { success: true, data: { entry, tenantCrmEntries } };
  } catch (err: unknown) {
    logger.error('saveTenantZaiDealAction failed', { error: toError(err).message });
    return { success: false, error: 'Failed to save deal to workspace CRM.', code: 'INTERNAL_ERROR' };
  }
}

export async function dismissTenantZaiDealAction(input: {
  domainOrSlug: string;
  removeFromCrm?: boolean;
}): Promise<
  ZaiActionResponse<{
    dismissedDomains: readonly string[];
    tenantCrmEntries: readonly ZaiTenantCrmEntry[];
  }>
> {
  try {
    const parsed = DismissDealInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'Invalid deal identifier.', code: 'VALIDATION_ERROR' };
    }
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;
    if (!auth.db) {
      return { success: false, error: 'Workspace database unavailable.', code: 'STORE_UNAVAILABLE' };
    }

    const result = await dismissTenantZaiDomain(
      auth.db,
      auth.tenantId,
      parsed.data.domainOrSlug,
      { removeFromCrm: parsed.data.removeFromCrm },
    );
    return { success: true, data: result };
  } catch (err: unknown) {
    const message = toError(err).message;
    if (message === 'INVALID_DOMAIN') {
      return { success: false, error: 'Invalid deal identifier.', code: 'VALIDATION_ERROR' };
    }
    logger.error('dismissTenantZaiDealAction failed', { error: message });
    return { success: false, error: 'Failed to dismiss deal.', code: 'INTERNAL_ERROR' };
  }
}

export async function restoreTenantZaiDealsAction(input?: {
  domainOrSlug?: string;
}): Promise<ZaiActionResponse<{ dismissedDomains: readonly string[] }>> {
  try {
    const parsed = RestoreDealsInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'Invalid restore payload.', code: 'VALIDATION_ERROR' };
    }
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;
    if (!auth.db) {
      return { success: false, error: 'Workspace database unavailable.', code: 'STORE_UNAVAILABLE' };
    }

    const dismissedDomains = await restoreTenantDismissedZaiDomain(
      auth.db,
      auth.tenantId,
      parsed.data?.domainOrSlug,
    );
    return { success: true, data: { dismissedDomains } };
  } catch (err: unknown) {
    const message = toError(err).message;
    if (message === 'INVALID_DOMAIN') {
      return { success: false, error: 'Invalid deal identifier.', code: 'VALIDATION_ERROR' };
    }
    logger.error('restoreTenantZaiDealsAction failed', { error: message });
    return { success: false, error: 'Failed to restore dismissed deals.', code: 'INTERNAL_ERROR' };
  }
}

export async function reauditMasterCatalogDealAction(input: {
  domainOrSlug: string;
}): Promise<ZaiActionResponse<ZaiReauditMasterDealOutput>> {
  try {
    const parsed = ReauditMasterDealInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: 'Invalid deal identifier.', code: 'VALIDATION_ERROR' };
    }
    const auth = await resolveAuthenticatedTenant();
    if (!auth.ok) return auth.response;

    const userTier = await getUserTier(auth.userId);
    if (userTier !== 'MASTER') {
      return {
        success: false,
        error: 'MASTER tier required to re-audit 347 catalog deals.',
        code: 'MASTER_TIER_REQUIRED',
      };
    }

    const res = await reauditMasterCatalogDomain(auth.db, parsed.data.domainOrSlug, {
      detectedBy: 'master_manual_reaudit',
    });
    if (!res.ok) {
      return { success: false, error: res.message, code: res.code };
    }

    return {
      success: true,
      data: {
        updatedItem: res.updatedItem,
        changed: res.changed,
        newEvent: res.newEvent,
        policyHistoryForDomain: res.policyHistoryForDomain,
      },
    };
  } catch (err: unknown) {
    logger.error('reauditMasterCatalogDealAction failed', { error: toError(err).message });
    return { success: false, error: 'Failed to re-audit MASTER catalog deal.', code: 'INTERNAL_ERROR' };
  }
}
