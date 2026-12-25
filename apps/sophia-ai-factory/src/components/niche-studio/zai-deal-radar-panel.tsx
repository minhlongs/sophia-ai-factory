/**
 * ZAi Multi-Tenant BYOK SaaS Deal Radar Panel
 *
 * Compact Zen Design OS V2 (DS-MKT-01) panel mounted in Video Studio Tab 1:
 * - Instant (<15ms, $0.00) 24 verified Direct-Brand Global SaaS Affiliate deals
 * - Live BYOK SaaS URL Probe with 7-day D1 cache & passive anti-bot/robots stop
 * - Isolated per-tenant D1 CRM bookmarks & human campaign approvals
 * - 1-Click Prefill into NicheCampaignForm (Sun Tzu 8-Node Studio)
 *
 * @module components/niche-studio/zai-deal-radar-panel
 */

'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  ZAI_VERIFIED_DEALS,
  isBlockedIntermediaryMarketplace,
  normalizeDismissedDomain,
  type ZaiFingerprintState,
  type ZaiRadarDeal,
  type ZaiTenantCrmEntry,
} from '@/tree/affiliate/zai-radar';
import * as zaiRadarActions from '@/forest/actions/zai-radar-actions';
import { computeDealCapitalLadderAdvice } from '@/forest/actions/niche-video-margin-guard';
import { ZaiBrandLogoAvatar } from './zai-brand-logo-avatar';
import {
  Master347VaultExplorer,
  MasterVaultLockedBanner,
} from './master-vault/master-347-vault-explorer';
import { MASTER_VAULT_COPY } from './master-vault/master-vault-copy';
import type {
  MasterVault347PayloadDto,
  ReauditMasterDealFn,
} from './master-vault/master-347-vault-types';

const ZAI_DISMISSED_STORAGE_KEY = 'sophia:zai-dismissed-v1';

interface DealEmpiricalStats {
  readonly clicks: number;
  readonly conversions: number;
  readonly epcUsd: number;
  readonly autoPauseRecommended: boolean;
}

function readDealEmpiricalStats(deal: ZaiRadarDeal): DealEmpiricalStats | null {
  const candidate = (deal as { empiricalStats?: unknown }).empiricalStats;
  if (!candidate || typeof candidate !== 'object') return null;
  const stats = candidate as Partial<DealEmpiricalStats>;
  if (
    !Number.isFinite(stats.clicks) ||
    !Number.isFinite(stats.conversions) ||
    !Number.isFinite(stats.epcUsd) ||
    typeof stats.autoPauseRecommended !== 'boolean'
  ) {
    return null;
  }
  return {
    clicks: stats.clicks as number,
    conversions: stats.conversions as number,
    epcUsd: stats.epcUsd as number,
    autoPauseRecommended: stats.autoPauseRecommended,
  };
}

type FilterTab = 'priority' | 'test' | 'firstpromoter' | 'crm';

interface ZaiDealRadarPanelProps {
  readonly locale: 'vi' | 'en';
  readonly onLoadDeal: (deal: ZaiRadarDeal) => void;
  readonly loadedDealSlug?: string | null;
  readonly onReauditMasterDeal?: ReauditMasterDealFn;
}

const COPY = {
  vi: {
    title: 'ZAi Radar Kèo SaaS Trực Tiếp Hãng',
    subtitle: 'Chỉ nhận chương trình SaaS trực tiếp hãng (không sàn trung gian). Sophia không giữ tiền hay Payout — chỉ đối soát $ để bạn tự rút trực tiếp tại cổng hãng.',
    badge: '100% Kèo Trực Tiếp Hãng SaaS · Chặn Sàn Trung Gian · Chỉ Đối Soát $ (Tự Rút Tại Web Hãng)',
    byokActive: 'BYOK LLM sẵn sàng',
    byokFallback: 'Chế độ $0.00 Deterministic',
    toggleExpand: 'Mở Radar Kèo',
    toggleCollapse: 'Thu gọn',
    tabPriority: 'PRIORITY (85–100)',
    tabTest: 'TEST (70–84)',
    tabFp: 'FirstPromoter',
    tabCrm: 'CRM Đã Duyệt',
    probePlaceholder: 'Dán URL SaaS bất kỳ (vd: https://framer.com hoặc Submagic)...',
    probeBtn: 'Quét & Chấm Điểm BYOK',
    probeLoading: 'Đang quét robots.txt & tín hiệu...',
    probeCacheHit: 'Trúng Cache D1 7 ngày ($0.00 crawl)',
    probeFresh: 'Đã quét trực tiếp & lưu Cache D1 7 ngày',
    probeByokTag: 'Hook tổng hợp bằng BYOK LLM',
    approveBtn: 'Duyệt Lưu CRM',
    approvingBtn: 'Đang lưu...',
    approvedBadge: 'Đã duyệt CRM',
    loadBtn: '1-Click Nạp Vào Xưởng Video',
    loadedBtn: 'Đã nạp vào Form',
    blockedLoadBtn: 'Đã Chặn · Không Nạp Sàn Trung Gian',
    cookieSafe: 'Cookie an toàn hơn Trial',
    cookieRisk: 'Cảnh báo Cookie < Trial',
    evidenceLink: 'Tự Rút $ Trực Tiếp Tại Cổng Hãng SaaS ↗',
    evidenceTitle: 'Cổng đối tác chính thức của hãng SaaS (Tự rút $ trực tiếp)',
    reconcileLabel: '$ Đối Soát Dự Kiến (Bear / Base / Bull)',
    intermediaryBlockedTitle: 'BỊ CHẶN — SÀN TRUNG GIAN',
    intermediaryBlockedHint:
      'ZAi chặn mọi sàn trung gian giữ tiền/chi trả hộ. Chỉ chấp nhận kèo trực tiếp hãng SaaS để bạn tự rút $.',
    rejectedHint: 'Kèo không đạt chuẩn an toàn ZAi và đã bị khóa nạp vào Xưởng Video.',
    emptyCrm: 'Chưa có kèo nào trong CRM workspace của bạn. Bấm "Duyệt Lưu CRM" trên bất kỳ kèo nào.',
    emptyDismissed: 'Tất cả kèo trong tab này đã được ẩn. Bấm "Khôi phục kèo đã ẩn" để xem lại.',
    dismissedPrefix: 'Đã ẩn kèo',
    dismissedSuffix: 'khỏi gợi ý.',
    undoBtn: 'Hoàn tác',
    restoreAllLabel: 'Khôi phục kèo đã ẩn',
    estimatedTag: 'Ước tính',
    errProbeDefault: 'Không thể quét tên miền SaaS lúc này.',
    errNetwork: 'Lỗi kết nối mạng khi quét tên miền.',
    errSaveCrm: 'Không thể lưu kèo vào CRM workspace.',
    errByCode: {
      ZAI_INVALID_URL: 'URL hoặc tên miền không hợp lệ. Vui lòng nhập dạng https://domain.com.',
      ZAI_SSRF_BLOCKED: 'Đã chặn vì bảo mật SSRF: chỉ chấp nhận tên miền HTTPS công khai.',
      ZAI_ROBOTS_DISALLOWED: 'Dừng thụ động: robots.txt của trang đích không cho phép quét tự động.',
      ZAI_PASSIVE_ANTIBOT_STOP: 'Dừng thụ động: trang đích trả về 401/403/429 hoặc CAPTCHA/Turnstile.',
      ZAI_FETCH_FAILED: 'Không thể truy cập trang đích lúc này.',
      ZAI_INTERMEDIARY_BLOCKED:
        'Đã chặn sàn trung gian hoặc kèo REJECT: ZAi chỉ duyệt chương trình trực tiếp hãng SaaS (tự rút $ tại web hãng).',
      UNAUTHORIZED: 'Vui lòng đăng nhập lại để sử dụng tính năng này.',
      STORE_UNAVAILABLE: 'Cơ sở dữ liệu workspace tạm thời không khả dụng.',
    },
  },
  en: {
    title: 'ZAi Direct-Brand SaaS Deal Radar',
    subtitle: 'Accepts only direct-brand SaaS partner programs (zero intermediary marketplaces). Sophia never holds or pays out funds — $ reconciliation only so you self-withdraw on the SaaS portal.',
    badge: '100% Direct-Brand SaaS · Zero Middleman Marketplaces · $ Reconciliation Only (Self-Withdraw on SaaS)',
    byokActive: 'BYOK LLM Ready',
    byokFallback: '$0.00 Deterministic Mode',
    toggleExpand: 'Expand Radar',
    toggleCollapse: 'Collapse',
    tabPriority: 'PRIORITY (85–100)',
    tabTest: 'TEST (70–84)',
    tabFp: 'FirstPromoter',
    tabCrm: 'My Approved CRM',
    probePlaceholder: 'Paste any SaaS URL (e.g. https://framer.com)...',
    probeBtn: 'BYOK Probe & Score',
    probeLoading: 'Checking robots.txt & signals...',
    probeCacheHit: '7-Day D1 Cache Hit ($0.00 crawl)',
    probeFresh: 'Live-probed & cached in D1 for 7 days',
    probeByokTag: 'BYOK LLM Hook Synthesized',
    approveBtn: 'Approve to CRM',
    approvingBtn: 'Saving...',
    approvedBadge: 'CRM Approved',
    loadBtn: 'Load into Sun Tzu Studio',
    loadedBtn: 'Loaded in Form',
    blockedLoadBtn: 'Blocked · Intermediary / Rejected',
    cookieSafe: 'Cookie >= Trial Safe',
    cookieRisk: 'Cookie < Trial Risk',
    evidenceLink: 'Self-Withdraw $ on SaaS Brand Portal ↗',
    evidenceTitle: 'Official SaaS brand partner portal (direct self-withdrawal)',
    reconcileLabel: 'Est. $ Reconciliation (Bear / Base / Bull)',
    intermediaryBlockedTitle: 'BLOCKED — INTERMEDIARY MARKETPLACE',
    intermediaryBlockedHint:
      'ZAi hard-rejects middleman payout marketplaces. Only direct-brand SaaS programs are allowed so you withdraw $ directly from the SaaS brand.',
    rejectedHint: 'This deal failed ZAi safety rules and is locked from loading into Video Studio.',
    emptyCrm: 'No deals saved in your workspace CRM yet. Click "Approve to CRM" on any deal.',
    emptyDismissed: 'All deals in this tab are hidden. Click "Restore hidden" to view them again.',
    dismissedPrefix: 'Dismissed',
    dismissedSuffix: 'from suggestions.',
    undoBtn: 'Undo',
    restoreAllLabel: 'Restore hidden',
    estimatedTag: 'Estimated',
    errProbeDefault: 'Unable to probe SaaS domain right now.',
    errNetwork: 'Network error while probing domain.',
    errSaveCrm: 'Failed to save deal to workspace CRM.',
    errByCode: {
      ZAI_INVALID_URL: 'Invalid URL or domain. Enter a valid public https:// domain.',
      ZAI_SSRF_BLOCKED: 'Blocked by SSRF guard: only public HTTPS domains are allowed.',
      ZAI_ROBOTS_DISALLOWED: 'Passive stop: target robots.txt disallows automated crawling.',
      ZAI_PASSIVE_ANTIBOT_STOP: 'Passive stop: target returned HTTP 401/403/429 or CAPTCHA/Turnstile.',
      ZAI_FETCH_FAILED: 'Could not reach target SaaS domain right now.',
      ZAI_INTERMEDIARY_BLOCKED:
        'Blocked intermediary marketplace or rejected deal: ZAi only approves direct-brand SaaS programs.',
      UNAUTHORIZED: 'Please sign in again to continue.',
      STORE_UNAVAILABLE: 'Workspace database is temporarily unavailable.',
    },
  },
} as const;

const FINGERPRINT_LABELS: Record<ZaiFingerprintState, { vi: string; en: string }> = {
  confirmed_active_integration: { vi: 'Xác thực hoạt động', en: 'Confirmed Active' },
  currently_detected: { vi: 'Đang phát hiện', en: 'Currently Detected' },
  detected_historically: { vi: 'Phát hiện lịch sử', en: 'Historical Signal' },
  unknown: { vi: 'Chưa xác định', en: 'Unknown Tracker' },
};

function normalizeDomainKey(domain: string): string {
  return normalizeDismissedDomain(domain);
}

function dedupeDomainKeys(domains: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of domains) {
    const key = normalizeDomainKey(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function readLocalDismissedDomains(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ZAI_DISMISSED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return dedupeDomainKeys(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return [];
  }
}

function writeLocalDismissedDomains(domains: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ZAI_DISMISSED_STORAGE_KEY, JSON.stringify(dedupeDomainKeys(domains)));
  } catch {
    // Storage quota or restricted browsing mode is non-fatal
  }
}

function formatUsd(amount: number): string {
  return `$${amount.toFixed(amount >= 100 ? 0 : 2)}`;
}

function resolveLocalizedError(
  locale: 'vi' | 'en',
  code: string | undefined,
  fallback: string,
): string {
  const map = COPY[locale].errByCode as Record<string, string>;
  if (code && map[code]) return map[code];
  return fallback;
}

function formatCapitalLadderBadge(
  deal: ZaiRadarDeal,
  locale: 'vi' | 'en',
  empiricalStats: DealEmpiricalStats | null,
): { readonly className: string; readonly label: string } {
  const ladderAdvice = computeDealCapitalLadderAdvice({
    weightedScore: deal.weightedScore,
    decision: deal.decision,
    evBaseUsd: deal.evBaseUsd,
    termsEstimated: deal.termsEstimated,
    autoPauseRecommended: empiricalStats?.autoPauseRecommended,
  });
  const breakEvenLabel = ladderAdvice.breakEvenViews4Beat.toLocaleString('en-US');
  if (ladderAdvice.recommendedStage === 'pause_or_pivot') {
    return {
      className: 'rounded bg-destructive/10 px-2 py-0.5 font-sans tabular-nums font-medium text-destructive',
      label:
        locale === 'vi'
          ? `Dừng / Đổi góc hook · V_BE ~${breakEvenLabel} views`
          : `Pause / Pivot Hook · V_BE ~${breakEvenLabel} views`,
    };
  }
  if (ladderAdvice.recommendedStage === 'tier0_flow_free') {
    return {
      className: 'rounded bg-accent px-2 py-0.5 font-sans tabular-nums font-medium text-accent-foreground',
      label:
        locale === 'vi'
          ? `Bậc 0: $0.00 Flow Probe · V_BE ~${breakEvenLabel} views`
          : `Tier 0: $0.00 Flow Probe · V_BE ~${breakEvenLabel} views`,
    };
  }
  return {
    className: 'rounded bg-primary/10 px-2 py-0.5 font-sans tabular-nums font-medium text-primary',
    label:
      locale === 'vi'
        ? `Bậc 1: ~$0.28 4-Beat · V_BE ~${breakEvenLabel} views`
        : `Tier 1: ~$0.28 4-Beat · V_BE ~${breakEvenLabel} views`,
  };
}

function ZaiDealCapitalLadderStrip({
  deal,
  locale,
}: {
  readonly deal: ZaiRadarDeal;
  readonly locale: 'vi' | 'en';
}) {
  const empiricalStats = readDealEmpiricalStats(deal);
  const badge = formatCapitalLadderBadge(deal, locale, empiricalStats);
  return (
    <div
      data-testid={`zai-deal-ladder-${deal.slug}`}
      className="flex flex-wrap items-center gap-1.5 text-[11px]"
    >
      <span className={badge.className}>{badge.label}</span>
      {empiricalStats && (
        <span className="rounded bg-muted px-2 py-0.5 font-sans tabular-nums text-muted-foreground">
          {locale === 'vi'
            ? `EPC thực: $${empiricalStats.epcUsd.toFixed(2)} (${empiricalStats.clicks} clicks)`
            : `Live EPC: $${empiricalStats.epcUsd.toFixed(2)} (${empiricalStats.clicks} clicks)`}
        </span>
      )}
      {empiricalStats?.autoPauseRecommended && (
        <span className="rounded border border-destructive/30 bg-destructive/10 px-2 py-0.5 font-sans tabular-nums font-medium text-destructive">
          {locale === 'vi'
            ? 'Tạm dừng / Đổi góc hook: ≥30 clicks, 0 đơn'
            : 'Pause / Pivot Hook: ≥30 clicks, 0 conversions'}
        </span>
      )}
    </div>
  );
}

function ZaiDealRejectedAlert({
  deal,
  locale,
  isIntermediaryBlocked,
}: {
  readonly deal: ZaiRadarDeal;
  readonly locale: 'vi' | 'en';
  readonly isIntermediaryBlocked: boolean;
}) {
  const c = COPY[locale];
  return (
    <div
      role="alert"
      data-testid={`zai-deal-rejected-${deal.slug}`}
      className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] leading-relaxed text-destructive"
    >
      <p className="font-semibold">
        {isIntermediaryBlocked
          ? `${c.intermediaryBlockedTitle} (${deal.network})`
          : `REJECT · ${deal.hardRejectReason ?? 'BLOCKED'}`}
      </p>
      <p className="mt-0.5">
        {isIntermediaryBlocked ? c.intermediaryBlockedHint : c.rejectedHint}
      </p>
    </div>
  );
}

function ZaiDealPortalRow({
  deal,
  locale,
  isIntermediaryBlocked,
}: {
  readonly deal: ZaiRadarDeal;
  readonly locale: 'vi' | 'en';
  readonly isIntermediaryBlocked: boolean;
}) {
  const c = COPY[locale];
  const withdrawalCandidate = deal.directWithdrawalPortalUrl ?? deal.programUrl;
  const safeWithdrawalUrl =
    !isIntermediaryBlocked && /^https:\/\//i.test(withdrawalCandidate)
      ? withdrawalCandidate
      : null;
  return (
    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
      {safeWithdrawalUrl ? (
        <a
          href={safeWithdrawalUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={c.evidenceTitle}
          data-testid={`zai-deal-portal-${deal.slug}`}
          className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted hover:border-primary/40 transition-colors"
        >
          {c.evidenceLink}
        </a>
      ) : (
        <span className="inline-flex min-h-[44px] items-center text-destructive">
          {c.blockedLoadBtn}
        </span>
      )}
      <span className="font-mono shrink-0">{deal.recommendedVanityCoupon}</span>
    </div>
  );
}

function ZaiDealCard({
  deal,
  locale,
  isApproved,
  isLoaded,
  isSaving,
  isAnySaving,
  onApprove,
  onLoad,
  onDismiss,
}: {
  readonly deal: ZaiRadarDeal;
  readonly locale: 'vi' | 'en';
  readonly isApproved: boolean;
  readonly isLoaded: boolean;
  readonly isSaving: boolean;
  readonly isAnySaving: boolean;
  readonly onApprove: (deal: ZaiRadarDeal) => void;
  readonly onLoad: (deal: ZaiRadarDeal) => void;
  readonly onDismiss: (deal: ZaiRadarDeal) => void;
}) {
  const c = COPY[locale];
  const cookieSafe = deal.cookieDays >= deal.freeTrialDays;
  const isIntermediaryBlocked = isBlockedIntermediaryMarketplace(deal.network);
  const isRejectedDeal = deal.decision === 'REJECT' || isIntermediaryBlocked;
  const dismissAriaLabel =
    locale === 'vi' ? `Xoá kèo ${deal.brandName}` : `Dismiss ${deal.brandName} deal`;
  const approveLabel = isSaving ? c.approvingBtn : isApproved ? c.approvedBadge : c.approveBtn;
  const loadLabel = isRejectedDeal ? c.blockedLoadBtn : isLoaded ? c.loadedBtn : c.loadBtn;

  return (
    <article
      className={
        isRejectedDeal
          ? 'rounded-lg border border-destructive/40 bg-destructive/5 p-3.5 flex flex-col justify-between gap-3'
          : 'rounded-lg border border-border bg-background p-3.5 flex flex-col justify-between gap-3'
      }
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ZaiBrandLogoAvatar brandName={deal.brandName} domain={deal.domain} />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground truncate">{deal.brandName}</h3>
              <p className="text-[11px] font-mono text-muted-foreground truncate">{deal.domain}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={
                isRejectedDeal
                  ? 'rounded-md bg-destructive/15 px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-destructive'
                  : 'rounded-md bg-secondary px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-secondary-foreground'
              }
            >
              {deal.decision} · {deal.weightedScore}
            </span>
            <button
              type="button"
              onClick={() => onDismiss(deal)}
              aria-label={dismissAriaLabel}
              title={dismissAriaLabel}
              data-testid={`zai-dismiss-deal-${deal.slug}`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-muted/30 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {isRejectedDeal && (
          <ZaiDealRejectedAlert
            deal={deal}
            locale={locale}
            isIntermediaryBlocked={isIntermediaryBlocked}
          />
        )}

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span
            className={
              isIntermediaryBlocked
                ? 'rounded bg-destructive/15 px-1.5 py-0.5 font-mono text-destructive'
                : 'rounded bg-muted px-1.5 py-0.5 font-mono text-muted-foreground'
            }
          >
            {deal.network}
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
            {FINGERPRINT_LABELS[deal.fingerprintState][locale]}
          </span>
          <span
            className={
              cookieSafe
                ? 'rounded bg-accent px-1.5 py-0.5 text-accent-foreground'
                : 'rounded bg-destructive/10 px-1.5 py-0.5 text-destructive'
            }
          >
            {deal.cookieDays}d / {deal.freeTrialDays}d · {cookieSafe ? c.cookieSafe : c.cookieRisk}
          </span>
        </div>

        <p className="text-xs text-foreground">
          {deal.commissionTerms}
          {deal.termsEstimated ? ` · ${c.estimatedTag}` : ''}
        </p>

        <div className="rounded-md bg-muted/40 p-2 space-y-1">
          <div className="text-[10px] font-medium text-muted-foreground text-center">
            {c.reconcileLabel}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div>
              <div className="text-[10px] text-muted-foreground">Bear</div>
              <div className="text-xs font-sans tabular-nums font-semibold text-foreground">
                {formatUsd(deal.evBearUsd)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">Base</div>
              <div className="text-xs font-sans tabular-nums font-semibold text-primary">
                {formatUsd(deal.evBaseUsd)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">Bull</div>
              <div className="text-xs font-sans tabular-nums font-semibold text-foreground">
                {formatUsd(deal.evBullUsd)}
              </div>
            </div>
          </div>
        </div>

        <ZaiDealCapitalLadderStrip deal={deal} locale={locale} />

        <ZaiDealPortalRow
          deal={deal}
          locale={locale}
          isIntermediaryBlocked={isIntermediaryBlocked}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          disabled={isAnySaving || isRejectedDeal}
          onClick={() => onApprove(deal)}
          className="min-h-[44px] rounded-lg border border-border bg-secondary px-2.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50 transition-colors"
        >
          {approveLabel}
        </button>
        <button
          type="button"
          disabled={isRejectedDeal}
          onClick={() => onLoad(deal)}
          className="min-h-[44px] rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {loadLabel}
        </button>
      </div>
    </article>
  );
}

function ZaiRadarProbeForm({
  locale,
  probeUrl,
  probeStatus,
  probeMessage,
  crmFeedback,
  onChangeUrl,
  onSubmit,
}: {
  readonly locale: 'vi' | 'en';
  readonly probeUrl: string;
  readonly probeStatus: 'idle' | 'loading' | 'success' | 'error';
  readonly probeMessage: string | null;
  readonly crmFeedback: { type: 'success' | 'error'; text: string } | null;
  readonly onChangeUrl: (val: string) => void;
  readonly onSubmit: (e: React.FormEvent) => void;
}) {
  const c = COPY[locale];
  return (
    <div className="space-y-2">
      <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          aria-label={c.probePlaceholder}
          placeholder={c.probePlaceholder}
          value={probeUrl}
          onChange={(e) => onChangeUrl(e.target.value)}
          className="min-h-[44px] flex-1 rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="submit"
          disabled={probeStatus === 'loading' || !probeUrl.trim()}
          className="min-h-[44px] rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {probeStatus === 'loading' ? c.probeLoading : c.probeBtn}
        </button>
      </form>
      {probeStatus === 'error' && probeMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {probeMessage}
        </div>
      )}
      {probeStatus === 'success' && probeMessage && (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground"
        >
          {probeMessage}
        </div>
      )}
      {crmFeedback && (
        <div
          role={crmFeedback.type === 'error' ? 'alert' : 'status'}
          className={
            crmFeedback.type === 'error'
              ? 'rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive'
              : 'rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground'
          }
        >
          {crmFeedback.text}
        </div>
      )}
    </div>
  );
}

interface LastDismissedDeal {
  readonly domain: string;
  readonly brandName: string;
}

function useZaiDismissedDeals() {
  // Always start empty on initial render to prevent Next.js SSR/client hydration mismatches.
  const [dismissedDomains, setDismissedDomains] = useState<readonly string[]>([]);
  const [lastDismissed, setLastDismissed] = useState<LastDismissedDeal | null>(null);
  const mutationEpochRef = useRef(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const dismissedDomainSet = useMemo(
    () => new Set(dismissedDomains.map(normalizeDomainKey)),
    [dismissedDomains],
  );

  const enqueueMutation = useCallback((task: () => Promise<void>) => {
    queueRef.current = queueRef.current.then(task, task);
  }, []);

  const hydrateDismissedFromCatalog = useCallback((serverDomains: readonly string[] | undefined) => {
    // Do not clobber optimistic mutations that already happened before catalog hydration returned.
    if (mutationEpochRef.current > 0) return;
    if (Array.isArray(serverDomains)) {
      const authoritative = dedupeDomainKeys(serverDomains);
      setDismissedDomains(authoritative);
      writeLocalDismissedDomains(authoritative);
      return;
    }
    const localFallback = readLocalDismissedDomains();
    if (localFallback.length > 0) {
      setDismissedDomains(localFallback);
    }
  }, []);

  const hydrateDismissedFromLocalFallback = useCallback(() => {
    if (mutationEpochRef.current > 0) return;
    const localFallback = readLocalDismissedDomains();
    if (localFallback.length > 0) {
      setDismissedDomains(localFallback);
    }
  }, []);

  const dismissDeal = useCallback(
    (
      deal: ZaiRadarDeal,
      onSyncCrm: (entries: readonly ZaiTenantCrmEntry[]) => void,
    ) => {
      const domainKey = normalizeDomainKey(deal.domain);
      const epoch = ++mutationEpochRef.current;
      setDismissedDomains((prev) => {
        const next = dedupeDomainKeys([domainKey, ...prev]);
        writeLocalDismissedDomains(next);
        return next;
      });
      setLastDismissed({ domain: domainKey, brandName: deal.brandName });

      enqueueMutation(async () => {
        try {
          const res = await zaiRadarActions.dismissTenantZaiDealAction({
            domainOrSlug: deal.domain,
            removeFromCrm: true,
          });
          if (epoch !== mutationEpochRef.current) return;
          if (res?.success && res.data) {
            const synced = dedupeDomainKeys(res.data.dismissedDomains);
            setDismissedDomains(synced);
            writeLocalDismissedDomains(synced);
            onSyncCrm(res.data.tenantCrmEntries);
          }
        } catch {
          // Fail-open locally when unauthenticated or offline
        }
      });
    },
    [enqueueMutation],
  );

  const restoreDomain = useCallback(
    (rawDomain: string, notifyServer: boolean) => {
      const domainKey = normalizeDomainKey(rawDomain);
      const epoch = ++mutationEpochRef.current;
      setDismissedDomains((prev) => {
        const next = prev.filter((item) => normalizeDomainKey(item) !== domainKey);
        writeLocalDismissedDomains(next);
        return next;
      });
      setLastDismissed((prev) => (prev?.domain === domainKey ? null : prev));

      if (!notifyServer) return;
      enqueueMutation(async () => {
        try {
          const res = await zaiRadarActions.restoreTenantZaiDealsAction({
            domainOrSlug: rawDomain,
          });
          if (epoch !== mutationEpochRef.current) return;
          if (res?.success && res.data) {
            const synced = dedupeDomainKeys(res.data.dismissedDomains);
            setDismissedDomains(synced);
            writeLocalDismissedDomains(synced);
          }
        } catch {
          // Fail-open locally when unauthenticated or offline
        }
      });
    },
    [enqueueMutation],
  );

  const undoLastDismiss = useCallback(() => {
    if (!lastDismissed) return;
    restoreDomain(lastDismissed.domain, true);
  }, [lastDismissed, restoreDomain]);

  const restoreAllDismissed = useCallback(() => {
    const epoch = ++mutationEpochRef.current;
    setDismissedDomains([]);
    setLastDismissed(null);
    writeLocalDismissedDomains([]);

    enqueueMutation(async () => {
      try {
        const res = await zaiRadarActions.restoreTenantZaiDealsAction();
        if (epoch !== mutationEpochRef.current) return;
        if (res?.success && res.data) {
          const synced = dedupeDomainKeys(res.data.dismissedDomains);
          setDismissedDomains(synced);
          writeLocalDismissedDomains(synced);
        }
      } catch {
        // Fail-open locally when unauthenticated or offline
      }
    });
  }, [enqueueMutation]);

  return {
    dismissedDomains,
    dismissedDomainSet,
    lastDismissed,
    hydrateDismissedFromCatalog,
    hydrateDismissedFromLocalFallback,
    dismissDeal,
    restoreDomain,
    undoLastDismiss,
    restoreAllDismissed,
  };
}

function ZaiRadarFilterBar({
  locale,
  activeTab,
  crmCount,
  dismissedCount,
  lastDismissed,
  onSelectTab,
  onRestoreAll,
  onUndoDismiss,
}: {
  readonly locale: 'vi' | 'en';
  readonly activeTab: FilterTab;
  readonly crmCount: number;
  readonly dismissedCount: number;
  readonly lastDismissed: LastDismissedDeal | null;
  readonly onSelectTab: (tab: FilterTab) => void;
  readonly onRestoreAll: () => void;
  readonly onUndoDismiss: () => void;
}) {
  const c = COPY[locale];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="ZAi Radar Filters">
          {(
            [
              ['priority', c.tabPriority],
              ['test', c.tabTest],
              ['firstpromoter', c.tabFp],
              ['crm', `${c.tabCrm} (${crmCount})`],
            ] as const
          ).map(([key, label]) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectTab(key)}
                className={
                  selected
                    ? 'min-h-[44px] rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors'
                    : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors'
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        {dismissedCount > 0 && (
          <button
            type="button"
            onClick={onRestoreAll}
            data-testid="zai-restore-all-dismissed"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-transparent px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {c.restoreAllLabel} ({dismissedCount})
            </span>
          </button>
        )}
      </div>

      {lastDismissed && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground"
        >
          <span>
            {c.dismissedPrefix} <strong>{lastDismissed.brandName}</strong> {c.dismissedSuffix}
          </span>
          <button
            type="button"
            onClick={onUndoDismiss}
            data-testid="zai-undo-dismiss"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-semibold text-primary hover:bg-muted transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{c.undoBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function ZaiRadarHeader({
  locale,
  hasByokLlmKey,
  expanded,
  onToggleExpand,
}: {
  readonly locale: 'vi' | 'en';
  readonly hasByokLlmKey: boolean;
  readonly expanded: boolean;
  readonly onToggleExpand: () => void;
}) {
  const c = COPY[locale];
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm sm:text-base font-semibold text-foreground">{c.title}</h2>
          <span className="inline-flex items-center rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
            {c.badge}
          </span>
          <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-mono text-muted-foreground">
            {hasByokLlmKey ? c.byokActive : c.byokFallback}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{c.subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onToggleExpand}
        className="min-h-[44px] rounded-lg border border-border bg-muted/40 px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors"
      >
        {expanded ? c.toggleCollapse : c.toggleExpand}
      </button>
    </div>
  );
}

function filterVisibleZaiDeals(params: {
  readonly activeTab: FilterTab;
  readonly deals: readonly ZaiRadarDeal[];
  readonly crmEntries: readonly ZaiTenantCrmEntry[];
  readonly dismissedDomainSet: ReadonlySet<string>;
  readonly probedDeal: ZaiRadarDeal | null;
}): readonly ZaiRadarDeal[] {
  const isNotDismissed = (deal: ZaiRadarDeal) =>
    !params.dismissedDomainSet.has(normalizeDomainKey(deal.domain));
  const probedKey = params.probedDeal ? normalizeDomainKey(params.probedDeal.domain) : null;
  const base = (
    params.probedDeal
      ? [params.probedDeal, ...params.deals.filter((d) => normalizeDomainKey(d.domain) !== probedKey)]
      : params.deals
  ).filter(isNotDismissed);
  if (params.activeTab === 'crm') return params.crmEntries.map((e) => e.deal).filter(isNotDismissed);
  if (params.activeTab === 'firstpromoter') return base.filter((d) => d.network === 'firstpromoter');
  if (params.activeTab === 'test') return base.filter((d) => d.decision === 'TEST');
  return base.filter(
    (d) => d.decision === 'PRIORITY' || (probedKey !== null && normalizeDomainKey(d.domain) === probedKey),
  );
}

function buildProbeFeedback(
  locale: 'vi' | 'en',
  deal: ZaiRadarDeal,
  cacheHit: boolean,
  usedByokLlm: boolean,
): { readonly status: 'success' | 'error'; readonly message: string } {
  const c = COPY[locale];
  const isIntermediary = isBlockedIntermediaryMarketplace(deal.network);
  if (deal.decision === 'REJECT' || isIntermediary) {
    const reason = deal.hardRejectReason ?? deal.network;
    if (isIntermediary) {
      return {
        status: 'error',
        message:
          locale === 'vi'
            ? `Bị chặn (${reason}): ${deal.brandName} dùng sàn trung gian (${deal.network}). ${c.intermediaryBlockedHint}`
            : `Blocked (${reason}): ${deal.brandName} runs on an intermediary marketplace (${deal.network}). ${c.intermediaryBlockedHint}`,
      };
    }
    return {
      status: 'error',
      message:
        locale === 'vi'
          ? `Bị từ chối (${reason}): ${deal.brandName}. ${c.rejectedHint}`
          : `Rejected (${reason}): ${deal.brandName}. ${c.rejectedHint}`,
    };
  }
  const parts: string[] = [cacheHit ? c.probeCacheHit : c.probeFresh];
  if (usedByokLlm) parts.push(c.probeByokTag);
  return {
    status: 'success',
    message: `${deal.brandName} (${deal.weightedScore}/100) · ${parts.join(' · ')}`,
  };
}

function MasterVaultViewSwitcher({
  locale,
  viewMode,
  onSelectMode,
}: {
  readonly locale: 'vi' | 'en';
  readonly viewMode: 'master_vault' | 'quick_radar';
  readonly onSelectMode: (mode: 'master_vault' | 'quick_radar') => void;
}) {
  const mvCopy = MASTER_VAULT_COPY[locale];
  return (
    <div
      role="tablist"
      aria-label="MASTER Vault View Switcher"
      data-testid="master-vault-view-switcher"
      className="flex flex-wrap gap-2"
    >
      <button
        type="button"
        role="tab"
        aria-selected={viewMode === 'master_vault'}
        onClick={() => onSelectMode('master_vault')}
        data-testid="master-view-tab-vault"
        className={
          viewMode === 'master_vault'
            ? 'min-h-[44px] rounded-lg bg-primary px-3.5 text-xs font-sans font-semibold text-primary-foreground transition-colors'
            : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3.5 text-xs font-sans font-medium text-foreground hover:bg-muted transition-colors'
        }
      >
        {mvCopy.modeMasterVault}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={viewMode === 'quick_radar'}
        onClick={() => onSelectMode('quick_radar')}
        data-testid="master-view-tab-quick"
        className={
          viewMode === 'quick_radar'
            ? 'min-h-[44px] rounded-lg bg-primary px-3.5 text-xs font-sans font-semibold text-primary-foreground transition-colors'
            : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3.5 text-xs font-sans font-medium text-foreground hover:bg-muted transition-colors'
        }
      >
        {mvCopy.modeQuickRadar}
      </button>
    </div>
  );
}

function ZaiQuickRadarGrid({
  locale,
  activeTab,
  visibleDeals,
  approvedDomainSet,
  loadedDealSlug,
  savingSlug,
  onApprove,
  onLoad,
  onDismiss,
}: {
  readonly locale: 'vi' | 'en';
  readonly activeTab: FilterTab;
  readonly visibleDeals: readonly ZaiRadarDeal[];
  readonly approvedDomainSet: ReadonlySet<string>;
  readonly loadedDealSlug?: string | null;
  readonly savingSlug: string | null;
  readonly onApprove: (deal: ZaiRadarDeal) => void;
  readonly onLoad: (deal: ZaiRadarDeal) => void;
  readonly onDismiss: (deal: ZaiRadarDeal) => void;
}) {
  const c = COPY[locale];
  if (visibleDeals.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/40 p-6 text-center text-xs leading-relaxed text-muted-foreground">
        {activeTab === 'crm' ? c.emptyCrm : c.emptyDismissed}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
      {visibleDeals.map((deal) => (
        <ZaiDealCard
          key={deal.slug}
          deal={deal}
          locale={locale}
          isApproved={approvedDomainSet.has(normalizeDomainKey(deal.domain))}
          isLoaded={loadedDealSlug === deal.slug}
          isSaving={savingSlug === deal.slug}
          isAnySaving={savingSlug !== null}
          onApprove={onApprove}
          onLoad={onLoad}
          onDismiss={onDismiss}
        />
      ))}
    </div>
  );
}

function useZaiCatalogState(
  hydrateDismissedFromCatalog: (serverDomains: readonly string[] | undefined) => void,
  hydrateDismissedFromLocalFallback: () => void,
) {
  const [deals, setDeals] = useState<readonly ZaiRadarDeal[]>(ZAI_VERIFIED_DEALS);
  const [crmEntries, setCrmEntries] = useState<readonly ZaiTenantCrmEntry[]>([]);
  const [hasByokLlmKey, setHasByokLlmKey] = useState(false);
  const [masterVault347, setMasterVault347] = useState<MasterVault347PayloadDto | null>(null);
  const [viewMode, setViewMode] = useState<'master_vault' | 'quick_radar'>('quick_radar');

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => zaiRadarActions.listZaiRadarCatalogAction())
      .then((res) => {
        if (!active) return;
        if (!res?.success || !res.data) {
          hydrateDismissedFromLocalFallback();
          return;
        }
        setDeals(res.data.verifiedDeals);
        setCrmEntries(res.data.tenantCrmEntries);
        setHasByokLlmKey(res.data.hasByokLlmKey);
        hydrateDismissedFromCatalog(res.data.dismissedDomains);
        const vaultPayload = (
          res.data as { masterVault347?: MasterVault347PayloadDto } | undefined
        )?.masterVault347;
        if (vaultPayload) {
          setMasterVault347(vaultPayload);
          if (vaultPayload.unlocked) {
            setViewMode('master_vault');
          }
        }
      })
      .catch(() => {
        if (active) hydrateDismissedFromLocalFallback();
      });
    return () => {
      active = false;
    };
  }, [hydrateDismissedFromCatalog, hydrateDismissedFromLocalFallback]);

  return {
    deals,
    crmEntries,
    setCrmEntries,
    hasByokLlmKey,
    masterVault347,
    viewMode,
    setViewMode,
  };
}

function resolveReauditMasterDealFn(
  override?: ReauditMasterDealFn,
): ReauditMasterDealFn | undefined {
  if (override) return override;
  try {
    if (!Object.prototype.hasOwnProperty.call(zaiRadarActions, 'reauditMasterCatalogDealAction')) {
      return undefined;
    }
    const candidate = (zaiRadarActions as { reauditMasterCatalogDealAction?: unknown })
      .reauditMasterCatalogDealAction;
    return typeof candidate === 'function' ? (candidate as ReauditMasterDealFn) : undefined;
  } catch {
    return undefined;
  }
}

export function ZaiDealRadarPanel({
  locale,
  onLoadDeal,
  loadedDealSlug,
  onReauditMasterDeal,
}: ZaiDealRadarPanelProps) {
  const c = COPY[locale];
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('priority');
  const [probeUrl, setProbeUrl] = useState('');
  const [probeStatus, setProbeStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [probeMessage, setProbeMessage] = useState<string | null>(null);
  const [probedDeal, setProbedDeal] = useState<ZaiRadarDeal | null>(null);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [crmFeedback, setCrmFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const dismissed = useZaiDismissedDeals();
  const catalog = useZaiCatalogState(
    dismissed.hydrateDismissedFromCatalog,
    dismissed.hydrateDismissedFromLocalFallback,
  );
  const resolvedReauditMasterDeal = resolveReauditMasterDealFn(onReauditMasterDeal);

  const approvedDomainSet = useMemo(
    () =>
      new Set(
        catalog.crmEntries
          .filter((e) => e.status === 'approved_for_campaign')
          .map((e) => normalizeDomainKey(e.deal.domain)),
      ),
    [catalog.crmEntries],
  );

  const visibleDeals = useMemo(
    () =>
      filterVisibleZaiDeals({
        activeTab,
        deals: catalog.deals,
        crmEntries: catalog.crmEntries,
        dismissedDomainSet: dismissed.dismissedDomainSet,
        probedDeal,
      }),
    [activeTab, catalog.crmEntries, catalog.deals, dismissed.dismissedDomainSet, probedDeal],
  );

  const handleDismissDeal = (deal: ZaiRadarDeal) => {
    const domainKey = normalizeDomainKey(deal.domain);
    catalog.setCrmEntries((prev) =>
      prev.filter(
        (entry) =>
          normalizeDomainKey(entry.deal.domain) !== domainKey && entry.deal.slug !== deal.slug,
      ),
    );
    setProbedDeal((prev) =>
      prev && normalizeDomainKey(prev.domain) === domainKey ? null : prev,
    );
    dismissed.dismissDeal(deal, catalog.setCrmEntries);
  };

  const handleProbeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!probeUrl.trim()) return;
    setProbeStatus('loading');
    setProbeMessage(null);
    try {
      const res = await zaiRadarActions.probeSaasDomainWithByokAction({
        url: probeUrl.trim(),
        locale,
      });
      if (!res.success || !res.data) {
        setProbeStatus('error');
        setProbeMessage(resolveLocalizedError(locale, res.code, res.error ?? c.errProbeDefault));
        return;
      }
      if (dismissed.dismissedDomainSet.has(normalizeDomainKey(res.data.deal.domain))) {
        dismissed.restoreDomain(res.data.deal.domain, true);
      }
      setProbedDeal(res.data.deal);
      setActiveTab('priority');
      const feedback = buildProbeFeedback(locale, res.data.deal, res.data.cacheHit, res.data.usedByokLlm);
      setProbeStatus(feedback.status);
      setProbeMessage(feedback.message);
    } catch {
      setProbeStatus('error');
      setProbeMessage(c.errNetwork);
    }
  };

  const handleApproveToCrm = async (deal: ZaiRadarDeal) => {
    setSavingSlug(deal.slug);
    setCrmFeedback(null);
    try {
      const res = await zaiRadarActions.saveTenantZaiDealAction({
        dealSlugOrDomain: deal.domain,
        customDeal: deal,
        approveForCampaign: true,
      });
      if (!res.success || !res.data) {
        setCrmFeedback({
          type: 'error',
          text: resolveLocalizedError(locale, res.code, res.error ?? c.errSaveCrm),
        });
      } else {
        catalog.setCrmEntries(res.data.tenantCrmEntries);
        if (dismissed.dismissedDomainSet.has(normalizeDomainKey(deal.domain))) {
          dismissed.restoreDomain(deal.domain, false);
        }
        setCrmFeedback({ type: 'success', text: `${deal.brandName} · ${c.approvedBadge}` });
      }
    } catch {
      setCrmFeedback({ type: 'error', text: c.errSaveCrm });
    } finally {
      setSavingSlug(null);
    }
  };

  return (
    <section
      aria-label={c.title}
      className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4"
    >
      <ZaiRadarHeader
        locale={locale}
        hasByokLlmKey={catalog.hasByokLlmKey}
        expanded={expanded}
        onToggleExpand={() => setExpanded((prev) => !prev)}
      />

      {expanded && (
        <div className="space-y-4">
          {catalog.masterVault347 && !catalog.masterVault347.unlocked && (
            <MasterVaultLockedBanner
              locale={locale}
              totalAudited={catalog.masterVault347.totalAudited}
            />
          )}

          {catalog.masterVault347?.unlocked && (
            <MasterVaultViewSwitcher
              locale={locale}
              viewMode={catalog.viewMode}
              onSelectMode={catalog.setViewMode}
            />
          )}

          {catalog.masterVault347?.unlocked && catalog.viewMode === 'master_vault' ? (
            <Master347VaultExplorer
              locale={locale}
              payload={catalog.masterVault347}
              loadedDealSlug={loadedDealSlug}
              onLoadDeal={onLoadDeal}
              onReauditMasterDeal={resolvedReauditMasterDeal}
            />
          ) : (
            <>
              <ZaiRadarProbeForm
                locale={locale}
                probeUrl={probeUrl}
                probeStatus={probeStatus}
                probeMessage={probeMessage}
                crmFeedback={crmFeedback}
                onChangeUrl={setProbeUrl}
                onSubmit={(e) => void handleProbeSubmit(e)}
              />

              <ZaiRadarFilterBar
                locale={locale}
                activeTab={activeTab}
                crmCount={catalog.crmEntries.length}
                dismissedCount={dismissed.dismissedDomains.length}
                lastDismissed={dismissed.lastDismissed}
                onSelectTab={setActiveTab}
                onRestoreAll={dismissed.restoreAllDismissed}
                onUndoDismiss={dismissed.undoLastDismiss}
              />

              <ZaiQuickRadarGrid
                locale={locale}
                activeTab={activeTab}
                visibleDeals={visibleDeals}
                approvedDomainSet={approvedDomainSet}
                loadedDealSlug={loadedDealSlug}
                savingSlug={savingSlug}
                onApprove={(d) => void handleApproveToCrm(d)}
                onLoad={onLoadDeal}
                onDismiss={handleDismissDeal}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
