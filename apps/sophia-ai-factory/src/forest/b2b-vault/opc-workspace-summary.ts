/**
 * Tenant-Safe OPC Workspace Summary Loader & Next-Priority Action Resolver.
 *
 * Strictly read-only D1 aggregation for `/dashboard` & `/dashboard/monetization`.
 * Enforces fail-closed multi-tenant isolation: non-admin operators only see B2B
 * scenarios, leads, and invoice requests attributed to their owned `tracking_links.id`
 * codes — never platform-wide `__operator_b2b_editorial__` rows.
 *
 * Layer: forest/b2b-vault (imports seed & tree only)
 * @module forest/b2b-vault/opc-workspace-summary
 */

import type { D1Database } from '@/seed/db/client';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  computeDemandBoostMultiplier,
  queryAnonymizedB2bVaultDemandSignals,
  type AnonymizedB2bVaultDemandSignal,
} from '@/tree/affiliate/b2b-vault';

export interface MaskedB2bLeadRow {
  readonly leadId: string;
  readonly maskedEmail: string;
  readonly emailDomain: string;
  readonly isWorkEmail: boolean;
  readonly primaryNiche: string;
  readonly leadTier: string;
  readonly leadScore: number;
  readonly consentVerified: boolean;
  readonly watchPriceDrift: boolean;
  readonly lastCrossSellStage: number;
  readonly latestScenarioId: string | null;
  readonly createdAt: string;
}

export interface B2bScenarioSummaryRow {
  readonly scenarioId: string;
  readonly slug: string;
  readonly mode: string;
  readonly teamSeats: number;
  readonly estimatedSpendCents: number;
  readonly estimatedSavingsCents: number;
  readonly breakEvenDays: number | null;
  readonly leadTier: string;
  readonly createdAt: string;
}

export interface MaskedUsdInvoiceRow {
  readonly invoiceRequestId: string;
  readonly maskedEmail: string;
  readonly companyName: string;
  readonly tierCode: string;
  readonly billingRail: string;
  readonly partnerRefCode: string | null;
  readonly status: string;
  readonly createdAt: string;
}

export interface OpcWorkspaceSummary {
  readonly totalSavedScenarios: number;
  readonly totalLeads: number;
  readonly verifiedLeadsCount: number;
  readonly whaleLeadsCount: number;
  readonly proLeadsCount: number;
  readonly activeWatchdogLeadsCount: number;
  readonly stage1SentCount: number;
  readonly stage2SentCount: number;
  readonly stage3SentCount: number;
  readonly usdInvoiceRequestsCount: number;
  readonly pendingApprovalsCount: number;
  readonly publishedPostsCount: number;
  readonly recentMaskedLeads: readonly MaskedB2bLeadRow[];
  readonly recentScenarios: readonly B2bScenarioSummaryRow[];
  readonly recentUsdInvoices: readonly MaskedUsdInvoiceRow[];
  readonly topDemandSignals: readonly AnonymizedB2bVaultDemandSignal[];
}

export interface OpcNextPriorityAction {
  readonly stage: 1 | 2 | 3 | 4 | 5;
  readonly badge: string;
  readonly title: string;
  readonly reason: string;
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly cliCommand: string;
}

export interface LoadOpcWorkspaceSummaryOptions {
  readonly userId?: string;
  readonly userRole?: string | null;
  readonly workspaceId?: string;
  readonly tenantScopeId?: string;
}

export function maskWorkEmailForUi(email: string): string {
  const trimmed = String(email ?? '').trim().toLowerCase();
  const atIdx = trimmed.lastIndexOf('@');
  if (atIdx <= 0) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (!domain) return '***';
  return `${local[0] ?? '*'}***@${domain}`;
}

export function createEmptyOpcWorkspaceSummary(): OpcWorkspaceSummary {
  return {
    totalSavedScenarios: 0,
    totalLeads: 0,
    verifiedLeadsCount: 0,
    whaleLeadsCount: 0,
    proLeadsCount: 0,
    activeWatchdogLeadsCount: 0,
    stage1SentCount: 0,
    stage2SentCount: 0,
    stage3SentCount: 0,
    usdInvoiceRequestsCount: 0,
    pendingApprovalsCount: 0,
    publishedPostsCount: 0,
    recentMaskedLeads: [],
    recentScenarios: [],
    recentUsdInvoices: [],
    topDemandSignals: [],
  };
}

async function safeQueryAll<T>(
  db: D1Database,
  sql: string,
  bindings: readonly unknown[],
): Promise<readonly T[]> {
  try {
    const res = await db.prepare(sql).bind(...bindings).all<T>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

async function safeQueryFirst<T>(
  db: D1Database,
  sql: string,
  bindings: readonly unknown[],
): Promise<T | null> {
  try {
    return (await db.prepare(sql).bind(...bindings).first<T>()) ?? null;
  } catch {
    return null;
  }
}

interface ScopeResolution {
  readonly mode: 'tenant_scope' | 'owner_subquery' | 'empty';
  readonly tenantScopeId: string;
  readonly ownerId: string;
  readonly userId: string;
}

async function resolveVaultReadScope(
  options?: LoadOpcWorkspaceSummaryOptions,
): Promise<ScopeResolution> {
  const explicitScope = options?.tenantScopeId?.trim();
  if (options?.userRole === 'admin') {
    return {
      mode: 'tenant_scope',
      tenantScopeId: explicitScope || DEFAULT_OPERATOR_TENANT_SCOPE_ID,
      ownerId: '',
      userId: '',
    };
  }
  if (explicitScope && explicitScope !== DEFAULT_OPERATOR_TENANT_SCOPE_ID) {
    return { mode: 'tenant_scope', tenantScopeId: explicitScope, ownerId: '', userId: '' };
  }
  const ownerId = options?.workspaceId?.trim() || options?.userId?.trim();
  if (!ownerId) {
    return { mode: 'empty', tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID, ownerId: '', userId: '' };
  }
  const userId = options?.userId?.trim() || ownerId;
  return { mode: 'owner_subquery', tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID, ownerId, userId };
}

async function loadOwnedPartnerRefCodes(
  db: D1Database,
  scope: ScopeResolution,
): Promise<readonly string[]> {
  if (scope.mode !== 'owner_subquery') return [];
  const [trackingRows, partnerRows, linkRows, refRows] = await Promise.all([
    safeQueryAll<{ code?: string }>(
      db,
      `SELECT UPPER(id) AS code FROM tracking_links WHERE tenant_id = ?`,
      [scope.ownerId],
    ),
    safeQueryAll<{ code?: string }>(
      db,
      `SELECT UPPER(partner_code) AS code FROM affiliate_partners WHERE user_id = ?`,
      [scope.userId],
    ),
    safeQueryAll<{ code?: string }>(
      db,
      `SELECT UPPER(code) AS code FROM affiliate_links WHERE user_id = ? OR tenant_id = ?`,
      [scope.userId, scope.ownerId],
    ),
    safeQueryAll<{ code?: string }>(
      db,
      `SELECT UPPER(code) AS code FROM referral_codes WHERE user_id = ? OR org_id = ?`,
      [scope.userId, scope.ownerId],
    ),
  ]);
  const codes = new Set<string>();
  for (const list of [trackingRows, partnerRows, linkRows, refRows]) {
    for (const row of list) {
      const c = typeof row.code === 'string' ? row.code.trim().toUpperCase() : '';
      if (c) codes.add(c);
    }
  }
  return Array.from(codes);
}

function buildWhereClause(
  scope: ScopeResolution,
  refColumn: 'creator_ref_code' | 'partner_ref_code',
  ownedPartnerCodes?: readonly string[],
): { clause: string; bindings: readonly unknown[] } {
  if (scope.mode === 'tenant_scope') {
    return { clause: 'tenant_scope_id = ?', bindings: [scope.tenantScopeId] };
  }
  if (refColumn === 'partner_ref_code') {
    if (!ownedPartnerCodes || ownedPartnerCodes.length === 0) {
      return { clause: '1 = 0', bindings: [] };
    }
    const placeholders = ownedPartnerCodes.map(() => '?').join(', ');
    return {
      clause: `UPPER(partner_ref_code) IN (${placeholders})`,
      bindings: ownedPartnerCodes,
    };
  }
  return {
    clause: `${refColumn} IN (SELECT id FROM tracking_links WHERE tenant_id = ?)`,
    bindings: [scope.ownerId],
  };
}

async function queryPublishingCounts(
  db: D1Database,
  ownerId: string | undefined,
): Promise<{ pendingApprovalsCount: number; publishedPostsCount: number }> {
  if (!ownerId) return { pendingApprovalsCount: 0, publishedPostsCount: 0 };
  const [pendingRow, publishedRow] = await Promise.all([
    safeQueryFirst<{ cnt?: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM publish_ledger WHERE tenant_id = ? AND decision = 'pending'`,
      [ownerId],
    ),
    safeQueryFirst<{ cnt?: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM publishing_jobs WHERE tenant_id = ? AND status = 'published'`,
      [ownerId],
    ),
  ]);
  return {
    pendingApprovalsCount: Math.max(0, Number(pendingRow?.cnt ?? 0)),
    publishedPostsCount: Math.max(0, Number(publishedRow?.cnt ?? 0)),
  };
}

async function queryScopedDemandSignals(
  db: D1Database,
  scope: ScopeResolution,
): Promise<readonly AnonymizedB2bVaultDemandSignal[]> {
  if (scope.mode === 'tenant_scope') {
    return queryAnonymizedB2bVaultDemandSignals(db, {
      tenantScopeId: scope.tenantScopeId,
      limit: 5,
    });
  }
  const where = buildWhereClause(scope, 'creator_ref_code');
  const rows = await safeQueryAll<{
    slug?: string;
    total_scenarios?: number;
    whale_count?: number;
    pro_count?: number;
    avg_spend_cents?: number | null;
  }>(
    db,
    `SELECT slug, COUNT(*) AS total_scenarios,
            SUM(CASE WHEN lead_tier = 'tier_a_whale' THEN 1 ELSE 0 END) AS whale_count,
            SUM(CASE WHEN lead_tier = 'tier_b_pro' THEN 1 ELSE 0 END) AS pro_count,
            AVG(estimated_spend_cents) AS avg_spend_cents
       FROM b2b_saved_scenarios WHERE ${where.clause}
      GROUP BY slug ORDER BY whale_count DESC, pro_count DESC, total_scenarios DESC LIMIT 5`,
    where.bindings,
  );
  return rows.map((row) => {
    const whale = Math.max(0, Number(row.whale_count ?? 0));
    const pro = Math.max(0, Number(row.pro_count ?? 0));
    return {
      slug: String(row.slug ?? '').trim().toLowerCase(),
      totalScenarios: Math.max(0, Number(row.total_scenarios ?? 0)),
      whaleScenarioCount: whale,
      proScenarioCount: pro,
      avgEstimatedMonthlySpendCents: Math.max(0, Math.round(Number(row.avg_spend_cents ?? 0))),
      demandBoostMultiplier: computeDemandBoostMultiplier(whale, pro),
    };
  });
}

export async function loadOpcWorkspaceSummary(
  db: D1Database | null,
  options?: LoadOpcWorkspaceSummaryOptions,
): Promise<OpcWorkspaceSummary> {
  if (!db) return createEmptyOpcWorkspaceSummary();
  const ownerId = options?.workspaceId?.trim() || options?.userId?.trim();
  const [scope, pubCounts] = await Promise.all([
    resolveVaultReadScope(options),
    queryPublishingCounts(db, ownerId),
  ]);
  if (scope.mode === 'empty') {
    return { ...createEmptyOpcWorkspaceSummary(), ...pubCounts };
  }

  const ownedPartnerCodes = await loadOwnedPartnerRefCodes(db, scope);
  const scWhere = buildWhereClause(scope, 'creator_ref_code');
  const invWhere = buildWhereClause(scope, 'partner_ref_code', ownedPartnerCodes);

  const [scAgg, leadAgg, invAgg, leadsRaw, scenariosRaw, invoicesRaw, topDemandSignals] =
    await Promise.all([
      safeQueryFirst<{ cnt?: number }>(
        db,
        `SELECT COUNT(*) AS cnt FROM b2b_saved_scenarios WHERE ${scWhere.clause}`,
        scWhere.bindings,
      ),
      safeQueryFirst<{
        total?: number;
        verified?: number;
        whale?: number;
        pro?: number;
        watchdog?: number;
        s1?: number;
        s2?: number;
        s3?: number;
      }>(
        db,
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN consent_verified = 1 THEN 1 ELSE 0 END) AS verified,
                SUM(CASE WHEN lead_tier = 'tier_a_whale' THEN 1 ELSE 0 END) AS whale,
                SUM(CASE WHEN lead_tier = 'tier_b_pro' THEN 1 ELSE 0 END) AS pro,
                SUM(CASE WHEN watch_price_drift = 1 AND unsubscribed_at IS NULL THEN 1 ELSE 0 END) AS watchdog,
                SUM(CASE WHEN last_cross_sell_stage >= 1 THEN 1 ELSE 0 END) AS s1,
                SUM(CASE WHEN last_cross_sell_stage >= 2 THEN 1 ELSE 0 END) AS s2,
                SUM(CASE WHEN last_cross_sell_stage >= 3 THEN 1 ELSE 0 END) AS s3
           FROM b2b_stack_leads WHERE ${scWhere.clause}`,
        scWhere.bindings,
      ),
      safeQueryFirst<{ cnt?: number }>(
        db,
        `SELECT COUNT(*) AS cnt FROM b2b_usd_invoice_requests WHERE ${invWhere.clause}`,
        invWhere.bindings,
      ),
      safeQueryAll<Record<string, unknown>>(
        db,
        `SELECT lead_id, email, email_domain, is_work_email, primary_niche, lead_tier, lead_score,
                consent_verified, watch_price_drift, last_cross_sell_stage, latest_scenario_id, created_at
           FROM b2b_stack_leads WHERE ${scWhere.clause} ORDER BY created_at DESC LIMIT 8`,
        scWhere.bindings,
      ),
      safeQueryAll<Record<string, unknown>>(
        db,
        `SELECT scenario_id, slug, mode, team_seats, estimated_spend_cents,
                estimated_savings_cents, break_even_days, lead_tier, created_at
           FROM b2b_saved_scenarios WHERE ${scWhere.clause} ORDER BY created_at DESC LIMIT 6`,
        scWhere.bindings,
      ),
      safeQueryAll<Record<string, unknown>>(
        db,
        `SELECT invoice_request_id, work_email, company_name, tier_code,
                billing_rail, partner_ref_code, status, created_at
           FROM b2b_usd_invoice_requests WHERE ${invWhere.clause} ORDER BY created_at DESC LIMIT 5`,
        invWhere.bindings,
      ),
      queryScopedDemandSignals(db, scope),
    ]);

  return {
    totalSavedScenarios: Math.max(0, Number(scAgg?.cnt ?? 0)),
    totalLeads: Math.max(0, Number(leadAgg?.total ?? 0)),
    verifiedLeadsCount: Math.max(0, Number(leadAgg?.verified ?? 0)),
    whaleLeadsCount: Math.max(0, Number(leadAgg?.whale ?? 0)),
    proLeadsCount: Math.max(0, Number(leadAgg?.pro ?? 0)),
    activeWatchdogLeadsCount: Math.max(0, Number(leadAgg?.watchdog ?? 0)),
    stage1SentCount: Math.max(0, Number(leadAgg?.s1 ?? 0)),
    stage2SentCount: Math.max(0, Number(leadAgg?.s2 ?? 0)),
    stage3SentCount: Math.max(0, Number(leadAgg?.s3 ?? 0)),
    usdInvoiceRequestsCount: Math.max(0, Number(invAgg?.cnt ?? 0)),
    ...pubCounts,
    recentMaskedLeads: leadsRaw.map((row) => ({
      leadId: String(row.lead_id ?? ''),
      maskedEmail: maskWorkEmailForUi(String(row.email ?? '')),
      emailDomain: String(row.email_domain ?? ''),
      isWorkEmail: Number(row.is_work_email ?? 0) === 1,
      primaryNiche: String(row.primary_niche ?? 'ai_video'),
      leadTier: String(row.lead_tier ?? 'tier_c_hobby'),
      leadScore: Number(row.lead_score ?? 0),
      consentVerified: Number(row.consent_verified ?? 0) === 1,
      watchPriceDrift: Number(row.watch_price_drift ?? 0) === 1,
      lastCrossSellStage: Number(row.last_cross_sell_stage ?? 0),
      latestScenarioId: row.latest_scenario_id ? String(row.latest_scenario_id) : null,
      createdAt: String(row.created_at ?? ''),
    })),
    recentScenarios: scenariosRaw.map((row) => ({
      scenarioId: String(row.scenario_id ?? ''),
      slug: String(row.slug ?? ''),
      mode: String(row.mode ?? 'review'),
      teamSeats: Number(row.team_seats ?? 1),
      estimatedSpendCents: Number(row.estimated_spend_cents ?? 0),
      estimatedSavingsCents: Number(row.estimated_savings_cents ?? 0),
      breakEvenDays: row.break_even_days == null ? null : Number(row.break_even_days),
      leadTier: String(row.lead_tier ?? 'tier_c_hobby'),
      createdAt: String(row.created_at ?? ''),
    })),
    recentUsdInvoices: invoicesRaw.map((row) => ({
      invoiceRequestId: String(row.invoice_request_id ?? ''),
      maskedEmail: maskWorkEmailForUi(String(row.work_email ?? '')),
      companyName: String(row.company_name ?? ''),
      tierCode: String(row.tier_code ?? 'MASTER'),
      billingRail: String(row.billing_rail ?? 'usdt_nowpayments'),
      partnerRefCode: row.partner_ref_code ? String(row.partner_ref_code) : null,
      status: String(row.status ?? 'requested'),
      createdAt: String(row.created_at ?? ''),
    })),
    topDemandSignals,
  };
}

function pickCopy(locale: 'vi' | 'en', vi: string, en: string): string {
  return locale === 'vi' ? vi : en;
}

function buildPriorityAction(
  stage: 1 | 2 | 3 | 4 | 5,
  locale: 'vi' | 'en',
  cfg: {
    titleVi: string;
    titleEn: string;
    reasonVi: string;
    reasonEn: string;
    ctaVi: string;
    ctaEn: string;
    ctaHref: string;
    cliCommand: string;
  },
): OpcNextPriorityAction {
  const stageNum = `0${stage}`;
  return {
    stage,
    badge: pickCopy(locale, `ƯU TIÊN #1 · BƯỚC ${stageNum}`, `PRIORITY #1 · STAGE ${stageNum}`),
    title: pickCopy(locale, cfg.titleVi, cfg.titleEn),
    reason: pickCopy(locale, cfg.reasonVi, cfg.reasonEn),
    ctaLabel: pickCopy(locale, cfg.ctaVi, cfg.ctaEn),
    ctaHref: cfg.ctaHref,
    cliCommand: cfg.cliCommand,
  };
}

export function resolveOpcNextPriorityAction(params: {
  readonly byokReady: boolean;
  readonly pendingApprovalsCount: number;
  readonly activeCampaignsCount: number;
  readonly totalVideosGenerated: number;
  readonly whaleLeadsCount: number;
  readonly topDemandSlug: string | null;
  readonly locale: 'vi' | 'en';
}): OpcNextPriorityAction {
  if (!params.byokReady) {
    return buildPriorityAction(1, params.locale, {
      titleVi: 'Dán 1 Khóa FAL_KEY BYOK ($10 trả theo lượt)',
      titleEn: 'Paste 1 FAL_KEY BYOK ($10 Pay-As-You-Go)',
      reasonVi: 'Mở khóa xưởng đúc gói 4K (1 Video Dài + 3 Shorts, ~$2.17/gói) với 0% phụ phí từ Sophia.',
      reasonEn: 'Unlock the 4K 1-Long + 3-Short KOL pack factory (~$2.17/pack) with 0% Sophia markup.',
      ctaVi: 'Mở Cài đặt BYOK',
      ctaEn: 'Open BYOK Settings',
      ctaHref: '/dashboard/settings?tab=apiKeys',
      cliCommand: 'zai doctor --verify-runtime',
    });
  }
  if (params.pendingApprovalsCount > 0) {
    return buildPriorityAction(3, params.locale, {
      titleVi: `Duyệt ${params.pendingApprovalsCount} bản nháp đang chờ Exit-7`,
      titleEn: `Review ${params.pendingApprovalsCount} Pending Exit-7 Drafts`,
      reasonVi: 'Các gói 4K đã qua kiểm định chất lượng đang chờ xác nhận con người để lên sóng đa kênh.',
      reasonEn: 'Quality-verified 4K packs are waiting for human sign-off before multi-platform publishing.',
      ctaVi: 'Mở Cổng Duyệt Exit-7',
      ctaEn: 'Open Exit-7 Approvals',
      ctaHref: '/dashboard/approvals',
      cliCommand: '[A] / Option+A',
    });
  }
  if (params.totalVideosGenerated === 0 && params.activeCampaignsCount === 0) {
    return buildPriorityAction(2, params.locale, {
      titleVi: 'Đúc Gói 4K Đầu Tiên (1 Dài 16:9 + 3 Ngắn 9:16)',
      titleEn: 'Produce First 4K Pack (1 Long + 3 Shorts)',
      reasonVi: 'Chọn 1 trong 347 kèo Direct-Brand SaaS và chạy kịch bản + bản nháp ở mức $0.00 trước khi duyệt.',
      reasonEn: 'Pick 1 of 347 Direct-Brand SaaS deals and draft scripts + storyboards at $0.00 before approving.',
      ctaVi: 'Mở Video Studio',
      ctaEn: 'Open Video Studio',
      ctaHref: '/video-studio',
      cliCommand: '/zai-atoz',
    });
  }
  if (params.whaleLeadsCount > 0) {
    const slugHint = params.topDemandSlug ? ` (${params.topDemandSlug})` : '';
    return buildPriorityAction(5, params.locale, {
      titleVi: `Kiểm Tra ${params.whaleLeadsCount} Whale B2B & Yêu Cầu Hóa Đơn USD${slugHint}`,
      titleEn: `Inspect ${params.whaleLeadsCount} Owned B2B Whale Leads & Direct USD${slugHint}`,
      reasonVi: 'Doanh nghiệp đang chạy kịch bản TCO trong Kho Tệp B2B của bạn — ưu tiên video & bài so sánh đúng kèo.',
      reasonEn: 'Corporate buyers are saving TCO scenarios in your Owned B2B Vault — double down on high-demand slugs.',
      ctaVi: 'Mở Kho Tệp B2B & USD',
      ctaEn: 'Open B2B Vault & USD',
      ctaHref: '/dashboard/monetization',
      cliCommand: '/zai-opc brief',
    });
  }
  return buildPriorityAction(4, params.locale, {
    titleVi: 'Chạy Tuần Tra Hậu Kỳ 6 Mốc & Hiệu Chuẩn GBrain',
    titleEn: 'Run 6-Window Post-Publish Canary Patrol',
    reasonVi: 'Soi CTR bao bì, tình trạng Pinned Bridge và khai thác bình luận đối thủ thành Short tiếp theo ($0.00).',
    reasonEn: 'Check packaging CTR, Pinned Bridge liveness, and mine viewer comments into $0.00 Short spinoffs.',
    ctaVi: 'Mở Trạm Tuần Tra & GBrain',
    ctaEn: 'Open Patrol & GBrain Hub',
    ctaHref: '/dashboard/youtube/analytics',
    cliCommand: '/zai-opc patrol',
  });
}
