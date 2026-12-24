'use client';

import { Link } from '@/navigation';
import {
  resolveU06Activities,
  resolveU06Kpis,
  type U06VariantProps,
} from './u06-contract';
import { U06ExportButton } from './u06-export-button';

function MobDarkHeader({
  brandName,
  tierLabel,
  statusLabel,
}: {
  brandName: string;
  tierLabel: string;
  statusLabel: string;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/15">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary-container text-[18px]" aria-hidden="true">
              neurology
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-on-surface truncate">{brandName}</span>
            <span className="font-mono text-[10px] text-tertiary uppercase truncate">{tierLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-surface-container-low font-mono text-[10px] text-on-surface-variant">
            {statusLabel}
          </span>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

function MobDarkBottomNav({ navItems }: { navItems: U06VariantProps['content']['mobDarkNav'] }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/15 pb-safe"
    >
      <div className="flex justify-around items-center h-16 px-2">
        {navItems.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex flex-col items-center justify-center min-w-[56px] min-h-[44px] gap-0.5 text-primary font-semibold'
                : 'flex flex-col items-center justify-center min-w-[56px] min-h-[44px] gap-0.5 text-on-surface-variant hover:text-on-surface'
            }
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-[10px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function U06GoldenMobDark({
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
          ? 'bg-surface font-sans text-on-surface antialiased flex flex-col w-full'
          : 'bg-surface font-sans text-on-surface antialiased flex flex-col min-h-screen w-full'
      }
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U06_MOB_DARK"
    >
      {/* Fixed Mobile Top Header */}
      {!embeddedInShell && (
        <MobDarkHeader
          brandName={content.brandName}
          tierLabel={tierLabel}
          statusLabel={isAuthenticated ? content.statusActive : content.statusGuest}
        />
      )}

      <BodyTag
        id={embeddedInShell ? undefined : 'main-content'}
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-1'
            : 'flex flex-col relative w-full px-4 pt-20 pb-24 bg-surface flex-1'
        }
      >
        <div className="flex flex-col w-full gap-5">
          {/* Welcome / Hero Block */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-bold tracking-tight text-on-surface">
                {content.greetingPrefix}, {displayName}
              </h1>
              <p className="text-xs leading-relaxed text-on-surface-variant">{content.subtitle}</p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Link
                href={content.primaryCtaHref}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-primary text-on-primary font-medium text-xs flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_circle
                </span>
                <span>{content.primaryCtaLabel}</span>
              </Link>
              <div className="flex flex-wrap items-start gap-2">
                <Link
                  href="/dashboard/settings?tab=apiKeys"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-full bg-surface-container-low flex items-center justify-center gap-1.5 text-on-surface font-mono text-[11px]"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
                    vpn_key
                  </span>
                  <span>{readiness?.readyForMissions ? content.byokReadyLabel : content.byokPendingLabel}</span>
                </Link>
                <U06ExportButton content={content} variant="compact" />
              </div>
            </div>
          </section>

          {/* Conditional BYOK Setup Banner */}
          {!readiness?.readyForMissions && (
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 p-4 flex flex-col gap-2">
              <p className="text-xs font-semibold text-on-surface">{content.setupBannerTitle}</p>
              <p className="text-[11px] text-on-surface-variant">{content.setupBannerBody}</p>
              <Link
                href="/setup"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
              >
                <span>{content.setupBannerCta}</span>
              </Link>
            </div>
          )}

          {/* Conditional Load Error Boundary */}
          {loadFailed && (
            <div
              data-testid="dashboard-load-error-boundary"
              role="alert"
              className="rounded-2xl bg-error-container/30 border border-error/40 p-4 text-xs text-on-surface"
            >
              <p className="font-semibold text-error">{content.loadErrorTitle}</p>
              <p className="text-on-surface-variant mt-0.5">{content.loadErrorBody}</p>
            </div>
          )}

          {/* 2x2 Real KPI Grid */}
          <section className="grid grid-cols-2 gap-3">
            {kpis.map((kpi) => (
              <div
                key={kpi.id}
                className="flex flex-col p-3.5 rounded-2xl bg-surface-container-low justify-between gap-2 border border-outline-variant/15"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-on-surface-variant truncate">{kpi.label}</span>
                  <span className="material-symbols-outlined text-primary text-[16px]" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </div>
                <div>
                  <div className="text-2xl font-bold tracking-tight text-on-surface tabular-nums">{kpi.value}</div>
                  <div className="text-[10px] text-on-surface-variant mt-0.5 truncate">{kpi.sublabel}</div>
                </div>
              </div>
            ))}
          </section>

          {/* Recent Activity List */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-on-surface">{content.recentActivityTitle}</h2>
              <Link href="/dashboard/campaigns" className="text-xs font-medium text-primary">
                {content.viewAllLabel}
              </Link>
            </div>

            {activities.length === 0 ? (
              <div className="rounded-2xl bg-surface-container-low p-5 text-center border border-outline-variant/15">
                <p className="text-xs font-semibold text-on-surface">{content.emptyActivityTitle}</p>
                <p className="text-[11px] text-on-surface-variant mt-1">{content.emptyActivityBody}</p>
                <Link
                  href="/video-studio"
                  className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container"
                >
                  {content.emptyActivityCta}
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {activities.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/15 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-on-surface truncate">{item.description}</p>
                      <p className="font-mono text-[10px] text-on-surface-variant uppercase mt-0.5">{item.type}</p>
                    </div>
                    <div className="flex flex-col items-end shrink-0 gap-0.5">
                      <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary font-mono text-[10px]">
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
      {!embeddedInShell && <MobDarkBottomNav navItems={content.mobDarkNav} />}
    </div>
  );
}
