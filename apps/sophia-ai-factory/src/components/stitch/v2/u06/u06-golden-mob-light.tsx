'use client';

import { Link } from '@/navigation';
import {
  resolveU06Activities,
  resolveU06Kpis,
  type U06VariantProps,
} from './u06-contract';
import { U06ExportButton } from './u06-export-button';

function MobLightHeader({
  brandName,
  mcuBalance,
  creditsUnit,
}: {
  brandName: string;
  mcuBalance: number;
  creditsUnit: string;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/20">
      <div className="h-16 px-4 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
              smart_toy
            </span>
          </div>
          <span className="text-base font-semibold text-on-surface">{brandName}</span>
        </Link>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant tabular-nums">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              bolt
            </span>
            <span>
              {mcuBalance} {creditsUnit}
            </span>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

function MobLightBottomNav({ navItems }: { navItems: U06VariantProps['content']['mobLightNav'] }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/20 pb-safe"
    >
      <div className="flex justify-around items-center h-16 px-2">
        {navItems.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex flex-col items-center justify-center gap-0.5 min-w-[60px] min-h-[44px] rounded-xl bg-primary-container text-on-primary-container font-medium px-2'
                : 'flex flex-col items-center justify-center gap-0.5 min-w-[60px] min-h-[44px] rounded-xl text-on-surface-variant hover:text-on-surface px-2'
            }
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-[10px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function U06GoldenMobLight({
  content,
  initialData,
  loadFailed,
  readiness,
  user,
  isAuthenticated,
  embeddedInShell = false,
}: U06VariantProps) {
  const displayName = user?.name || user?.email || content.defaultGreetingName;
  const kpis = resolveU06Kpis(initialData, readiness, content);
  const activities = resolveU06Activities(initialData);
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-sans text-on-surface antialiased flex flex-col w-full' : 'bg-surface font-sans text-on-surface antialiased flex flex-col min-h-screen w-full'}
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U06_MOB_LIGHT"
    >
      {/* Fixed Mobile Top Header */}
      {!embeddedInShell && <MobLightHeader brandName={content.brandName} mcuBalance={readiness?.mcuBalance ?? 0} creditsUnit={content.creditsUnit} />}

      <BodyTag
        id={embeddedInShell ? undefined : 'main-content'}
        className={embeddedInShell ? 'flex flex-col relative w-full bg-surface flex-grow' : 'flex flex-col relative w-full px-4 pt-20 pb-24 bg-surface flex-grow'}
      >
        <div className="flex flex-col w-full space-y-5">
          {/* Section 1: Workspace Switcher & Notification Sub-Header (USER_U06_MOB_LIGHT) */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-low border border-outline-variant/25 px-3 py-1.5 text-xs font-medium text-on-surface">
              <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                domain
              </span>
              <span className="truncate max-w-[200px]">{content.workspaceLabel}</span>
            </div>
            <Link
              href="/dashboard/settings"
              aria-label={content.locale === 'vi' ? 'Thông báo' : 'Notifications'}
              className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant/25 flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                notifications
              </span>
            </Link>
          </div>

          {/* Welcome Banner */}
          <section className="bg-primary-container text-on-primary-container p-5 rounded-2xl relative overflow-hidden shadow-sm">
            <div className="flex justify-between items-start gap-3">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-xs opacity-90 mb-1">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span>{isAuthenticated ? content.statusActive : content.statusGuest}</span>
                </div>
                <h1 className="text-xl font-semibold">
                  {content.greetingPrefix}, {displayName}
                </h1>
                <p className="text-xs opacity-90 mt-1">{content.subtitle}</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-surface/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  bolt
                </span>
              </div>
            </div>
          </section>

          {/* Conditional BYOK Setup Banner */}
          {!readiness?.readyForMissions && (
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 flex flex-col gap-2">
              <p className="text-xs font-semibold text-on-surface">{content.setupBannerTitle}</p>
              <p className="text-[11px] text-on-surface-variant">{content.setupBannerBody}</p>
              <Link
                href="/setup"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
              >
                {content.setupBannerCta}
              </Link>
            </div>
          )}

          {/* Conditional Load Error Boundary */}
          {loadFailed && (
            <div
              data-testid="dashboard-load-error-boundary"
              role="alert"
              className="rounded-2xl bg-error-container/40 border border-error/40 p-4 text-xs text-on-surface"
            >
              <p className="font-semibold text-error">{content.loadErrorTitle}</p>
              <p className="text-on-surface-variant mt-0.5">{content.loadErrorBody}</p>
            </div>
          )}

          {/* 2x2 KPI Grid Cards */}
          <section className="grid grid-cols-2 gap-3">
            {kpis.map((kpi) => (
              <div
                key={kpi.id}
                className="bg-surface-container-low p-4 rounded-2xl flex flex-col justify-between border border-outline-variant/20"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="font-sans text-[11px] font-medium text-on-surface-variant leading-snug">{kpi.label}</span>
                  <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </div>
                <div>
                  <div className="text-2xl font-semibold text-on-surface tabular-nums">{kpi.value}</div>
                  <p className="text-[11px] text-on-surface-variant mt-0.5 line-clamp-2">{kpi.sublabel}</p>
                </div>
              </div>
            ))}
          </section>

          {/* Quick Actions */}
          <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold text-on-surface px-1">{content.quickActionsTitle}</h2>
            <div className="flex items-center gap-2 overflow-x-auto py-1 -mx-4 px-4 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
              <Link
                href="/video-studio"
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-primary text-on-primary px-4 py-2 rounded-full text-xs font-medium shadow-sm"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_circle
                </span>
                <span>{content.firstValueCtaLabel}</span>
              </Link>
              <Link
                href={content.primaryCtaHref}
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-surface-container-high text-on-surface px-4 py-2 rounded-full text-xs font-medium"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  videocam
                </span>
                <span>{content.primaryCtaLabel}</span>
              </Link>
              <U06ExportButton content={content} variant="compact" />
            </div>
          </section>

          {/* Recent Activity Feed */}
          <section className="flex flex-col gap-3">
            <div className="flex justify-between items-center px-1">
              <h2 className="text-base font-semibold text-on-surface">{content.recentActivityTitle}</h2>
              <Link href="/dashboard/campaigns" className="text-xs text-primary font-medium">
                {content.viewAllLabel}
              </Link>
            </div>

            {activities.length === 0 ? (
              <div className="bg-surface-container-low p-5 rounded-2xl text-center border border-outline-variant/20">
                <p className="text-xs font-semibold text-on-surface">{content.emptyActivityTitle}</p>
                <p className="text-[11px] text-on-surface-variant mt-1">{content.emptyActivityBody}</p>
                <Link
                  href="/video-studio"
                  className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
                >
                  {content.emptyActivityCta}
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {activities.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="bg-surface-container-low p-3.5 rounded-2xl flex items-center justify-between gap-3 border border-outline-variant/20"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-on-surface truncate">{item.description}</h3>
                      <p className="font-mono text-[11px] text-on-surface-variant uppercase">{item.type}</p>
                    </div>
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-mono text-[10px]">
                        {item.status}
                      </span>
                      <span className="font-mono text-[10px] text-on-surface-variant tabular-nums">{item.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </BodyTag>

      {/* Fixed Mobile Bottom Navigation Bar */}
      {!embeddedInShell && <MobLightBottomNav navItems={content.mobLightNav} />}
    </div>
  );
}
