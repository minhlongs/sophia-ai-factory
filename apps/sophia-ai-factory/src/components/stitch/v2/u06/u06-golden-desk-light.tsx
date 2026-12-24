'use client';

import { Link } from '@/navigation';
import {
  resolveU06Activities,
  resolveU06Kpis,
  type U06VariantProps,
} from './u06-contract';
import { U06ExportButton } from './u06-export-button';

interface U06DeskLightSidebarProps {
  content: U06VariantProps['content'];
}

function U06DeskLightSidebar({ content }: U06DeskLightSidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/25">
      <div className="px-8 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="text-lg font-semibold text-primary">
          {content.brandName}
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-1" aria-label="Workspace navigation">
        {content.deskLightNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex items-center px-4 py-3 rounded-xl bg-primary-container text-on-primary-container font-bold transition-all'
                : 'flex items-center px-4 py-3 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-sm">{item.label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}

interface U06DeskLightTopbarProps {
  content: U06VariantProps['content'];
  mcuBalance: number;
}

function U06DeskLightTopbar({ content, mcuBalance }: U06DeskLightTopbarProps) {
  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl shadow-sm z-40 flex items-center justify-between px-8 border-b border-outline-variant/20">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-lg text-xs text-on-surface">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            corporate_fare
          </span>
          <span>{content.workspaceLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-lg font-mono text-xs text-primary tabular-nums">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            bolt
          </span>
          <span>
            {mcuBalance} {content.creditsUnit}
          </span>
        </div>
        <Link
          href="/dashboard/settings"
          aria-label="Notifications"
          className="relative p-2 rounded-full hover:bg-surface-container transition-colors"
        >
          <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
            notifications
          </span>
        </Link>
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
            person
          </span>
        </div>
      </div>
    </header>
  );
}

interface U06DeskLightMainGridProps {
  content: U06VariantProps['content'];
  activities: ReturnType<typeof resolveU06Activities>;
  readiness: U06VariantProps['readiness'];
  isAuthenticated: boolean;
}

function U06DeskLightMainGrid({
  content,
  activities,
  readiness,
  isAuthenticated,
}: U06DeskLightMainGridProps) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Left 2 cols: Recent Activity */}
      <div className="lg:col-span-2 bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-outline-variant/25">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-on-surface">{content.recentActivityTitle}</h2>
            <p className="text-xs text-on-surface-variant">{content.pipelinesSubtitle}</p>
          </div>
          <Link
            href="/dashboard/campaigns"
            className="font-mono text-xs px-3 py-1 bg-surface-container text-primary rounded-full"
          >
            {content.viewAllLabel}
          </Link>
        </div>

        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container-low p-8 text-center">
            <span className="material-symbols-outlined text-primary text-[32px] mb-2" aria-hidden="true">
              movie_creation
            </span>
            <p className="text-sm font-semibold text-on-surface">{content.emptyActivityTitle}</p>
            <p className="text-xs text-on-surface-variant mt-1 max-w-md">{content.emptyActivityBody}</p>
            <Link
              href="/video-studio"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
            >
              <span>{content.emptyActivityCta}</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {activities.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 p-4 rounded-xl bg-surface-container-low"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-medium text-on-surface truncate">{item.description}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono text-[11px] uppercase">
                      {item.type}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-mono text-[11px]">
                      {item.status}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs text-on-surface-variant shrink-0 tabular-nums">
                  {item.date}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right 1 col: Vault & Payment Gateways */}
      <div className="space-y-6">
        <Link
          href="/dashboard/settings?tab=apiKeys"
          className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-outline-variant/25 block hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-on-surface">{content.vaultCardTitle}</h2>
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              security
            </span>
          </div>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between">
              <span className="text-xs text-on-surface">{content.authGuardLabel}</span>
              <span className="font-mono text-xs text-primary">
                {isAuthenticated ? content.statusActive : content.statusGuest}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between">
              <span className="text-xs text-on-surface">{content.byokVaultLabel}</span>
              <span className="font-mono text-xs text-primary">
                {readiness?.byokEncrypted ? content.securedLabel : content.needsSetupLabel}
              </span>
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/monetization"
          className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-outline-variant/25 block hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-on-surface">{content.paymentGatewaysTitle}</h2>
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              payments
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/20">
              <p className="text-sm font-medium text-on-surface">1-Key FAL_KEY · ZAi Radar</p>
              <p className="font-mono text-[11px] text-on-surface-variant mt-1">{content.payOsDesc}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/20">
              <p className="text-sm font-medium text-on-surface">NOWPayments (USDT)</p>
              <p className="font-mono text-[11px] text-on-surface-variant mt-1">{content.nowPaymentsDesc}</p>
            </div>
          </div>
        </Link>
      </div>
    </section>
  );
}

export function U06GoldenDeskLight({
  content,
  initialData,
  loadFailed,
  readiness,
  user,
  isAuthenticated,
  embeddedInShell = false,
}: U06VariantProps) {
  const displayName = user?.name || user?.email || content.defaultGreetingName;
  const tierLabel = user?.tier || readiness?.tier || 'BASIC';
  const kpis = resolveU06Kpis(initialData, readiness, content);
  const activities = resolveU06Activities(initialData);
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-background font-sans text-on-surface antialiased w-full'
          : 'bg-background font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U06_DESK_LIGHT"
    >
      {/* Distinct 7-Item Fixed 256px Left Sidebar */}
      {!embeddedInShell && <U06DeskLightSidebar content={content} />}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-64'}>
        {/* Fixed 64px Top Header */}
        {!embeddedInShell && (
          <U06DeskLightTopbar content={content} mcuBalance={readiness?.mcuBalance ?? 0} />
        )}

        <BodyTag
          id={embeddedInShell ? undefined : 'main-content'}
          className={embeddedInShell ? 'relative bg-background' : 'relative pt-16 bg-background min-h-screen p-8'}
        >
          <div className="flex flex-col w-full space-y-8">
            {/* Executive Welcome Header */}
            <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2.5 py-1 rounded-full bg-surface-container text-primary font-mono text-xs uppercase tracking-wider">
                    {tierLabel}
                  </span>
                  <span className="text-on-surface-variant font-mono text-xs">
                    {isAuthenticated ? content.statusActive : content.statusGuest}
                  </span>
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-on-surface">
                  {content.greetingPrefix}, {displayName}
                </h1>
              </div>

              <div className="flex flex-wrap items-start gap-3">
                <div className="flex items-center gap-3 bg-surface-container-low px-4 py-2.5 rounded-xl border border-outline-variant/25">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span className="text-xs font-medium text-on-surface">
                    {readiness?.readyForMissions ? content.byokReadyLabel : content.byokPendingLabel}
                  </span>
                  <span className="text-outline-variant" aria-hidden="true">•</span>
                  <span className="text-xs font-medium text-primary">{content.vaultBadge}</span>
                </div>
                <U06ExportButton content={content} variant="light" />
              </div>
            </section>

            {/* Conditional BYOK Setup Banner */}
            {!readiness?.readyForMissions && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl bg-surface-container-lowest border border-outline-variant/35 px-5 py-4 shadow-sm">
                <div>
                  <p className="text-sm font-semibold text-on-surface">{content.setupBannerTitle}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{content.setupBannerBody}</p>
                </div>
                <Link
                  href="/setup"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 transition-opacity"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    vpn_key
                  </span>
                  <span>{content.setupBannerCta}</span>
                </Link>
              </div>
            )}

            {/* Conditional Load Error Boundary */}
            {loadFailed && (
              <div
                data-testid="dashboard-load-error-boundary"
                role="alert"
                className="rounded-xl bg-error-container/40 border border-error/40 px-5 py-4 text-sm text-on-surface"
              >
                <p className="font-semibold text-error">{content.loadErrorTitle}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{content.loadErrorBody}</p>
              </div>
            )}

            {/* 4-Card KPI Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {kpis.map((kpi) => (
                <div
                  key={kpi.id}
                  className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-outline-variant/25 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-xs text-on-surface-variant">{kpi.label}</span>
                      <span className="material-symbols-outlined text-primary p-2 bg-surface-container rounded-lg" aria-hidden="true">
                        {kpi.icon}
                      </span>
                    </div>
                    <div className="text-3xl font-semibold text-on-surface tabular-nums mb-1">{kpi.value}</div>
                    <div className="text-xs text-on-surface-variant">{kpi.sublabel}</div>
                  </div>
                  <div className="mt-6 pt-4 border-t border-surface-container flex items-center justify-between font-mono text-xs text-on-surface-variant">
                    <span>{kpi.footerLabel}</span>
                    <span className="text-primary tabular-nums">{kpi.footerValue}</span>
                  </div>
                </div>
              ))}
            </section>

            {/* Quick Actions Bar */}
            <section className="bg-surface-container-low p-4 rounded-xl flex flex-wrap items-center justify-between gap-4 border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  flash_on
                </span>
                <span className="text-sm font-medium text-on-surface">{content.quickActionsTitle}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/video-studio"
                  className="inline-flex min-h-[44px] items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add_circle
                  </span>
                  <span>{content.firstValueCtaLabel}</span>
                </Link>
                <Link
                  href={content.primaryCtaHref}
                  className="inline-flex min-h-[44px] items-center gap-2 bg-surface-container-lowest hover:bg-surface-container text-on-surface px-4 py-2 rounded-xl text-xs font-medium border border-outline-variant/25 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    videocam
                  </span>
                  <span>{content.primaryCtaLabel}</span>
                </Link>
                <Link
                  href="/setup"
                  className="inline-flex min-h-[44px] items-center gap-2 bg-surface-container-lowest hover:bg-surface-container text-on-surface px-4 py-2 rounded-xl text-xs font-medium border border-outline-variant/25 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    key
                  </span>
                  <span>{content.setupBannerCta}</span>
                </Link>
              </div>
            </section>

            {/* Two-Column Main Content Area (lg:grid-cols-3) */}
            <U06DeskLightMainGrid
              activities={activities}
              content={content}
              isAuthenticated={isAuthenticated}
              readiness={readiness}
            />
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
