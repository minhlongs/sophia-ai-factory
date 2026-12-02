'use client';

import { Link } from '@/navigation';
import {
  resolveU06Activities,
  resolveU06Kpis,
  type U06VariantProps,
} from './u06-contract';
import { U06ExportButton } from './u06-export-button';

export function U06GoldenDeskDark({
  content,
  initialData,
  loadFailed,
  readiness,
  user,
  isAuthenticated,
}: U06VariantProps) {
  const displayName = user?.name || user?.email || content.defaultGreetingName;
  const tierLabel = user?.tier || readiness?.tier || 'BASIC';
  const kpis = resolveU06Kpis(initialData, readiness, content);
  const activities = resolveU06Activities(initialData);
  const completionRate = Math.min(100, Math.max(0, Math.round(initialData?.campaignMetrics.successRate ?? 0)));

  return (
    <div
      className="bg-surface font-sans text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U06_DESK_DARK"
    >
      {/* Fixed 256px Left Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/15">
        <div className="px-6 mb-8 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary-container text-[20px]" aria-hidden="true">
                neurology
              </span>
            </div>
            <span className="text-lg font-semibold text-on-surface tracking-tight">{content.brandName}</span>
          </Link>
        </div>

        <div className="px-4 mb-6">
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
                dns
              </span>
              <span className="text-sm font-medium truncate">{content.workspaceLabel}</span>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[16px]" aria-hidden="true">
              unfold_more
            </span>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1" aria-label="Workspace navigation">
          {content.deskDarkNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'flex items-center px-3 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-semibold transition-all'
                  : 'flex items-center px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
              }
            >
              <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
                {item.icon}
              </span>
              <span className="text-sm">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="px-4 pt-4 border-t border-outline-variant/20">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                person
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-on-surface truncate">{displayName}</p>
              <p className="font-mono text-[11px] text-on-surface-variant truncate uppercase">{tierLabel}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="pl-64">
        {/* Fixed 64px Topbar */}
        <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-8 border-b border-outline-variant/15">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/campaigns"
              className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                search
              </span>
              <span className="text-sm">{content.searchPlaceholder}</span>
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/settings"
              aria-label="Notifications"
              className="w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant transition-colors relative"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" />
            </Link>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                person
              </span>
            </div>
          </div>
        </header>

        <main id="main-content" className="relative pt-16 bg-surface min-h-screen">
          <div className="flex flex-col w-full px-8 py-8 space-y-8 bg-surface text-on-surface">
            {/* Band 1: Top Console Bar */}
            <section className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-surface-container-low p-6 rounded-xl shadow-md border border-outline-variant/15">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary-container flex items-center justify-center text-on-primary-container shadow-sm shrink-0">
                  <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                    terminal
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
                      {content.consoleTitle}
                    </h1>
                    <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-primary font-mono text-[11px] uppercase">
                      {tierLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-on-surface-variant font-mono text-xs">
                    <span className="flex items-center gap-1.5 text-tertiary">
                      <span className="w-2 h-2 rounded-full bg-tertiary" aria-hidden="true" />
                      {isAuthenticated ? content.statusActive : content.statusGuest}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>{readiness?.readyForMissions ? content.byokReadyLabel : content.byokPendingLabel}</span>
                    <span aria-hidden="true">•</span>
                    <span>{content.vaultBadge}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-start gap-3 w-full md:w-auto">
                <U06ExportButton content={content} variant="dark" />
                <Link
                  href={content.primaryCtaHref}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:opacity-90 transition-opacity shadow-md"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    add_task
                  </span>
                  <span>{content.primaryCtaLabel}</span>
                </Link>
              </div>
            </section>

            {/* Conditional BYOK Setup Banner */}
            {!readiness?.readyForMissions && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl bg-surface-container-low border border-outline-variant/25 px-5 py-4">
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
                className="rounded-xl bg-error-container/30 border border-error/40 px-5 py-4 text-sm text-on-surface"
              >
                <p className="font-semibold text-error">{content.loadErrorTitle}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{content.loadErrorBody}</p>
              </div>
            )}

            {/* Band 2: Four Core Metric Cards */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {kpis.map((kpi) => (
                <div
                  key={kpi.id}
                  className="bg-surface-container p-6 rounded-xl shadow-lg flex flex-col justify-between relative overflow-hidden border border-outline-variant/10"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                        {kpi.label}
                      </span>
                      <span className="material-symbols-outlined text-primary text-[24px]" aria-hidden="true">
                        {kpi.icon}
                      </span>
                    </div>
                    <p className="text-3xl font-semibold text-on-surface tabular-nums mb-1">{kpi.value}</p>
                    <p className="text-xs text-on-surface-variant">{kpi.sublabel}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-outline-variant/10 flex items-center justify-between font-mono text-xs">
                    <span className="text-tertiary">{kpi.footerLabel}</span>
                    <span className="text-on-surface tabular-nums">{kpi.footerValue}</span>
                  </div>
                </div>
              ))}
            </section>

            {/* Band 3: Main Grid (2-col Pipelines Table + 1-col Side Stack) */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left 2 cols: Active Pipelines / Recent Activity */}
              <div className="lg:col-span-2 bg-surface-container p-6 rounded-xl shadow-lg flex flex-col border border-outline-variant/10">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-semibold text-on-surface">{content.pipelinesTitle}</h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">{content.pipelinesSubtitle}</p>
                  </div>
                  <Link
                    href="/dashboard/campaigns"
                    className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface font-mono text-xs hover:opacity-90 transition-opacity"
                  >
                    {content.viewAllLabel}
                  </Link>
                </div>

                {activities.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-xl bg-surface-container-low p-8 text-center">
                    <span className="material-symbols-outlined text-primary text-[32px] mb-2" aria-hidden="true">
                      movie_creation
                    </span>
                    <p className="text-sm font-semibold text-on-surface">{content.emptyActivityTitle}</p>
                    <p className="text-xs text-on-surface-variant mt-1 max-w-md">{content.emptyActivityBody}</p>
                    <Link
                      href="/dashboard/first-value"
                      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        auto_awesome
                      </span>
                      <span>{content.emptyActivityCta}</span>
                    </Link>
                  </div>
                ) : (
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-outline-variant/20 text-on-surface-variant font-mono text-xs">
                          <th className="py-3 px-4">{content.colActivity}</th>
                          <th className="py-3 px-4">{content.colType}</th>
                          <th className="py-3 px-4">{content.colStatus}</th>
                          <th className="py-3 px-4 text-right">{content.colDate}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/10 text-sm text-on-surface">
                        {activities.slice(0, 6).map((item) => (
                          <tr key={item.id} className="hover:bg-surface-container-high/50 transition-colors">
                            <td className="py-3.5 px-4 font-medium text-on-surface">{item.description}</td>
                            <td className="py-3.5 px-4 font-mono text-xs text-tertiary uppercase">{item.type}</td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-mono text-xs">
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs text-on-surface-variant tabular-nums">
                              {item.date}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Utilization Strip */}
                <div className="mt-6 pt-6 border-t border-outline-variant/10">
                  <div className="flex items-center justify-between mb-2 font-mono text-xs">
                    <span className="text-on-surface-variant uppercase tracking-wider">{content.utilizationTitle}</span>
                    <span className="text-primary tabular-nums">{completionRate}% • {content.utilizationSummary}</span>
                  </div>
                  <div className="w-full h-3 bg-surface-container-low rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${completionRate}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right 1 col: 3-Card Stack */}
              <div className="flex flex-col gap-6">
                {/* Card 1: Studio Quick-Launch (No External URLs) */}
                <div className="bg-surface-container p-6 rounded-xl shadow-lg border border-outline-variant/10">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-on-surface">{content.studioCardTitle}</h2>
                    <span className="font-mono text-xs text-tertiary">{content.studioCardBadge}</span>
                  </div>
                  <div className="w-full rounded-lg bg-surface-container-low p-5 mb-4 border border-outline-variant/15 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary text-[28px]" aria-hidden="true">
                        videocam
                      </span>
                      <div>
                        <p className="text-sm font-medium text-on-surface">{content.firstValueCtaLabel}</p>
                        <p className="font-mono text-[11px] text-on-surface-variant">
                          {readiness?.providersConfigured.length ?? 0} BYOK
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-on-surface-variant mb-4">{content.studioCardBody}</p>
                  <Link
                    href="/dashboard/first-value"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container hover:opacity-90 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      play_arrow
                    </span>
                    <span>{content.studioCardCta}</span>
                  </Link>
                </div>

                {/* Card 2: Vault & Session Guard */}
                <Link
                  href="/setup"
                  className="bg-surface-container p-6 rounded-xl shadow-lg border border-outline-variant/10 hover:border-primary/40 transition-colors block"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-on-surface">{content.vaultCardTitle}</h2>
                    <span className="material-symbols-outlined text-primary" aria-hidden="true">
                      security
                    </span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0" aria-hidden="true">
                          verified_user
                        </span>
                        <span className="text-sm text-on-surface truncate">{content.authGuardLabel}</span>
                      </div>
                      <span className="font-mono text-xs text-tertiary shrink-0 text-right">
                        {isAuthenticated ? content.statusActive : content.statusGuest}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0" aria-hidden="true">
                          key
                        </span>
                        <span className="text-sm text-on-surface truncate">{content.byokVaultLabel}</span>
                      </div>
                      <span className="font-mono text-xs text-tertiary shrink-0 text-right">
                        {readiness?.byokEncrypted ? content.securedLabel : content.needsSetupLabel}
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Card 3: Payment Gateways (NOWPayments + PayOS) */}
                <Link
                  href="/dashboard/monetization"
                  className="bg-surface-container p-6 rounded-xl shadow-lg border border-outline-variant/10 hover:border-primary/40 transition-colors block"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-on-surface">{content.paymentGatewaysTitle}</h2>
                    <span className="material-symbols-outlined text-primary" aria-hidden="true">
                      payments
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-surface-container-low flex flex-col justify-between border border-outline-variant/10">
                      <div className="flex items-center justify-between mb-2">
                        <span className="material-symbols-outlined text-primary" aria-hidden="true">
                          currency_bitcoin
                        </span>
                        <span className="w-2 h-2 rounded-full bg-tertiary" aria-hidden="true" />
                      </div>
                      <span className="text-sm font-medium text-on-surface">NOWPayments</span>
                      <span className="font-mono text-[11px] text-on-surface-variant mt-1">
                        {content.nowPaymentsDesc}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-surface-container-low flex flex-col justify-between border border-outline-variant/10">
                      <div className="flex items-center justify-between mb-2">
                        <span className="material-symbols-outlined text-primary" aria-hidden="true">
                          qr_code_2
                        </span>
                        <span className="w-2 h-2 rounded-full bg-tertiary" aria-hidden="true" />
                      </div>
                      <span className="text-sm font-medium text-on-surface">PayOS</span>
                      <span className="font-mono text-[11px] text-on-surface-variant mt-1">
                        {content.payOsDesc}
                      </span>
                    </div>
                  </div>
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
