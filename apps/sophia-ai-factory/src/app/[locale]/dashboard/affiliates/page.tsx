/**
 * Workspace external-affiliate results dashboard.
 *
 * Distinguishes unauthenticated / unconnected / empty / loading-error / ready.
 * An error is never rendered as $0.00, a failed kill-switch read is never
 * rendered as "off", and a multi-currency ledger is never summed into one USD
 * figure. A video or click count that could not be read is rendered as
 * unavailable, never as 0. External affiliate earnings (Domain B) are separate
 * from subscription billing, Refer Sophia and partner payouts.
 *
 * Layer: app/[locale]/dashboard/affiliates (Presentation)
 */

import React from 'react';
import { Link } from '@/navigation';
import {
  DashboardSubnavPills,
  MONETIZATION_SUBNAV_ITEMS,
} from '@/forest/dashboard/dashboard-subnav-pills';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { createServerClient } from '@/seed/db/client';
import { getAffiliateKillSwitchState, type KillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import {
  AffiliateCockpitView,
  generateExecutiveCockpitSnapshot,
  mapDomainBToReconciliationSummary,
} from '@/land/affiliates/dashboard';
import {
  DASHBOARD_STATE_COPY,
  effectiveCommissionByCurrency,
  resolveDashboardViewState,
  type DashboardViewState,
} from '@/land/affiliates/dashboard/dashboard-load-state';
import {
  fetchWorkspaceDomainBReconciliation,
  type DomainBReconciliationSummary,
} from '@/land/affiliates/reconciliation/workspace-domain-b-reconciliation';
import { computeDirectSaasReconciliationRows } from '@/land/affiliates/reconciliation/direct-saas-reconciliation-ledger';
import {
  EMPTY_RECONCILIATION,
  AffiliateHookRankingTable,
  type AffiliateMetrics,
} from './affiliates-dashboard-sections';
import { DirectSaasReconciliationPanel } from './direct-saas-reconciliation-panel';
import {
  AFFILIATE_METRICS_UNAVAILABLE,
  loadWorkspaceAffiliateMetrics,
  type WorkspaceAffiliateMetrics,
} from '@/land/affiliates/affiliate-live-metrics';

export interface AffiliateDashboardData {
  tenantId: string;
  domainBSummary?: DomainBReconciliationSummary;
  metrics: AffiliateMetrics;
  /** Which production figures could actually be read, so the UI never shows a zero it invented. */
  metricAvailability: WorkspaceAffiliateMetrics['availability'];
  killSwitch: KillSwitchState;
  view: DashboardViewState;
}

function extractRawD1(db: unknown): D1Database | null {
  const candidate = db as { unwrap?: () => D1Database; prepare?: unknown };
  if (typeof candidate.unwrap === 'function') {
    return candidate.unwrap();
  }
  if (typeof candidate.prepare === 'function') {
    return db as D1Database;
  }
  return null;
}

async function fetchAuthenticatedAffiliateState(userId: string) {
  let tenantId = userId;
  let dbAvailable = false;
  let queryOk = false;
  let summary: DomainBReconciliationSummary | undefined;
  let workspaceMetrics = AFFILIATE_METRICS_UNAVAILABLE;
  const killSwitch: KillSwitchState = { active: true, known: false, reason: 'NOT_READ' };

  try {
    const db = createServerClient();
    const orgId = await resolveOrgId(userId, db);
    tenantId = orgId ?? userId;

    const rawD1 = extractRawD1(db);
    dbAvailable = rawD1 !== null;
    if (rawD1) {
      // Video and bridge-click counts are keyed by user id: campaigns and
      // affiliate_partners both carry user_id and no tenant column.
      workspaceMetrics = await loadWorkspaceAffiliateMetrics(rawD1, userId);
      const domainBRes = await fetchWorkspaceDomainBReconciliation(rawD1, tenantId);
      queryOk = domainBRes.ok;
      if (domainBRes.ok) summary = domainBRes.value;
    }
    const state = await getAffiliateKillSwitchState(tenantId);
    killSwitch.active = state.active;
    killSwitch.known = state.known;
    killSwitch.reason = state.reason;
  } catch (err) {
    dbAvailable = false;
    queryOk = false;
    killSwitch.known = false;
    killSwitch.reason = err instanceof Error ? err.message : String(err);
  }

  return { tenantId, dbAvailable, queryOk, summary, workspaceMetrics, killSwitch };
}

export async function loadWorkspaceAffiliateDashboardData(): Promise<AffiliateDashboardData> {
  let userId: string | undefined;
  try {
    const user = await getCurrentUser();
    userId = user?.id;
  } catch {
    userId = undefined;
  }

  const authenticated = Boolean(userId);
  const loaded = userId
    ? await fetchAuthenticatedAffiliateState(userId)
    : {
        tenantId: 'unauthenticated',
        dbAvailable: false,
        queryOk: false,
        summary: undefined,
        workspaceMetrics: AFFILIATE_METRICS_UNAVAILABLE,
        killSwitch: { active: true, known: false, reason: 'NOT_READ' } as KillSwitchState,
      };

  const view = resolveDashboardViewState({
    authenticated,
    dbAvailable: loaded.dbAvailable,
    queryOk: loaded.queryOk,
    killSwitchKnown: loaded.killSwitch.known,
    summary: loaded.summary,
  });

  // Only a single-currency, successfully loaded ledger yields a headline value.
  const totalCommissionUsd =
    view.state === 'ready' && view.financialsAvailable && loaded.summary?.isSingleCurrency
      ? loaded.summary.effectiveCommissionCents / 100
      : 0;

  return {
    tenantId: loaded.tenantId,
    domainBSummary: loaded.summary,
    metrics: { ...loaded.workspaceMetrics.metrics, totalCommissionUsd },
    metricAvailability: loaded.workspaceMetrics.availability,
    killSwitch: loaded.killSwitch,
    view,
  };
}

function AffiliateLoadStateBanner({
  isVi,
  stateCopy,
  view,
  killSwitch,
}: {
  isVi: boolean;
  stateCopy: string;
  view: DashboardViewState;
  killSwitch: KillSwitchState;
}) {
  const isWarning = view.state === 'error' || !killSwitch.known;
  return (
    <div
      role="status"
      data-testid="affiliate-load-state"
      data-state={view.state}
      className={
        isWarning
          ? 'rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300'
          : 'rounded-lg border bg-card p-4 text-sm text-muted-foreground'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{stateCopy}</p>
        {view.state === 'empty' && (
          <Link
            href="/video-studio"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            {isVi ? '+ Săn kèo ZAi & Tạo Video KOL' : '+ Pick ZAi Deal & Create KOL Video'}
          </Link>
        )}
      </div>
      {!killSwitch.known && view.state !== 'unauthenticated' ? (
        <p className="mt-1 text-xs">
          {isVi
            ? 'Trạng thái công tắc dừng khẩn cấp chưa xác minh — các tác vụ chi tiêu bị tạm dừng.'
            : 'Emergency halt state is unknown — spending actions are paused (fail-closed).'}
        </p>
      ) : null}
    </div>
  );
}

function EffectiveCommissionValue({
  isVi,
  view,
  totalCommissionUsd,
  perCurrency,
}: {
  isVi: boolean;
  view: DashboardViewState;
  totalCommissionUsd: number;
  perCurrency: Array<{ currency: string; amount: number }>;
}) {
  if (view.state === 'ready' && view.financialsAvailable) {
    return (
      <h3 className="text-3xl font-bold mt-2 text-primary">
        ${totalCommissionUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          {view.currencies[0] ?? 'USD'}
        </span>
      </h3>
    );
  }
  if (view.state === 'ready') {
    // Multi-currency: no FX rate source exists, so show each currency.
    return (
      <ul className="mt-2 space-y-1">
        {perCurrency.map((entry) => (
          <li key={entry.currency} className="text-lg font-semibold text-primary">
            {entry.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {entry.currency}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <h3 className="text-xl font-semibold mt-2 text-muted-foreground" data-testid="earnings-unavailable">
      {isVi ? 'Không có số liệu' : 'Not available'}
    </h3>
  );
}

function AffiliateMetricCardsGrid({
  isVi,
  view,
  metrics,
  metricAvailability,
  perCurrency,
}: {
  isVi: boolean;
  view: DashboardViewState;
  metrics: AffiliateMetrics;
  metricAvailability: WorkspaceAffiliateMetrics['availability'];
  perCurrency: Array<{ currency: string; amount: number }>;
}) {
  const clicksCaption = metricAvailability.totalBridgeClicks
    ? (isVi ? 'Dữ liệu workspace' : 'Workspace data')
    : (isVi ? 'Chưa đọc được số liệu' : 'Could not be read');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">
          {isVi ? 'Hoa Hồng Hiệu Lực' : 'Effective Commission'}
        </p>
        <EffectiveCommissionValue
          isVi={isVi}
          view={view}
          totalCommissionUsd={metrics.totalCommissionUsd}
          perCurrency={perCurrency}
        />
        <p className="text-xs text-muted-foreground mt-1">
          {isVi ? 'Chờ duyệt / đã duyệt / đã trả / đã đảo chiều' : 'Pending / approved / paid / reversed'}
        </p>
      </div>

      <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">
          {isVi ? 'Lượt Click Qua Bridge Page' : 'Bridge Page Clicks'}
        </p>
        {metricAvailability.totalBridgeClicks ? (
          <h3 className="text-3xl font-bold mt-2" data-testid="bridge-clicks-count">
            {metrics.totalBridgeClicks.toLocaleString()}
          </h3>
        ) : (
          <h3 className="text-xl font-semibold mt-2 text-muted-foreground" data-testid="bridge-clicks-unavailable">
            {isVi ? 'Không có số liệu' : 'Not available'}
          </h3>
        )}
        <p className="text-xs text-muted-foreground mt-1">{clicksCaption}</p>
      </div>

      <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">
          {isVi ? 'Trạng Thái Sản Xuất' : 'Production State'}
        </p>
        <h3 className="text-xl font-semibold mt-2">
          {metricAvailability.totalVideosGenerated ? metrics.totalVideosGenerated : '—'}
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          {isVi ? 'Số video đã tạo' : 'Videos produced'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {isVi ? 'Queue chưa phải là media đã render' : 'A queued job is not rendered media'}
        </p>
      </div>
    </div>
  );
}

export default async function AffiliatesDashboardPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await props.params;
  const locale = rawLocale === 'vi' ? 'vi' : 'en';
  const isVi = locale === 'vi';
  const { tenantId, domainBSummary, metrics, metricAvailability, killSwitch, view } =
    await loadWorkspaceAffiliateDashboardData();

  const reconciliation = domainBSummary
    ? mapDomainBToReconciliationSummary(domainBSummary)
    : { ...EMPTY_RECONCILIATION, tenantId };

  const cockpitSnapshot = generateExecutiveCockpitSnapshot({
    tenantId,
    reconciliation,
    scalingDecisions: [],
    // A failed read fails closed AND is shown as unknown, never as "off".
    killSwitchActive: killSwitch.active || !killSwitch.known,
    domainBSummary,
  });

  const stateCopy = DASHBOARD_STATE_COPY[view.state][locale];
  const perCurrency = domainBSummary ? effectiveCommissionByCurrency(domainBSummary) : [];
  const directSaasReport = computeDirectSaasReconciliationRows({
    summary: domainBSummary,
  });

  return (
    <div className="space-y-8 p-6 max-w-7xl mx-auto">
      <DashboardSubnavPills
        items={MONETIZATION_SUBNAV_ITEMS}
        activeId="affiliates"
        isVi={isVi}
        ariaLabelVi="Chuyển mục doanh thu & đối tác"
        ariaLabelEn="Switch monetization and affiliate views"
      />
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          {isVi ? 'Kết Quả Affiliate' : 'Affiliate Results'}
        </h1>
        <p className="text-muted-foreground mt-1">
          {isVi
            ? 'Chỉ số liệu hoa hồng affiliate bên ngoài của workspace — tách biệt với thanh toán gói dịch vụ và Refer Sophia.'
            : 'External affiliate commission only — separate from subscription billing and Refer Sophia.'}
        </p>
      </div>

      {/* Explicit connection / safety state, never a silent zero. */}
      <AffiliateLoadStateBanner
        isVi={isVi}
        stateCopy={stateCopy}
        view={view}
        killSwitch={killSwitch}
      />

      <AffiliateCockpitView snapshot={cockpitSnapshot} locale={locale} />

      <DirectSaasReconciliationPanel
        report={directSaasReport}
        isVi={isVi}
        loadState={view.state}
      />

      <AffiliateMetricCardsGrid
        isVi={isVi}
        view={view}
        metrics={metrics}
        metricAvailability={metricAvailability}
        perCurrency={perCurrency}
      />

      <AffiliateHookRankingTable locale={locale} />
    </div>
  );
}
