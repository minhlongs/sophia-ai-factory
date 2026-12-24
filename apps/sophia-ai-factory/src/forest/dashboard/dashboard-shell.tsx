"use client";

/**
 * Canonical Stitch-Only User Application Shell
 * Layer: forest/dashboard (Infrastructure Orchestrators & UI)
 *
 * Single authoritative presentation shell for all authenticated User Workspace
 * routes outside self-shelled Stitch Golden Views. Reuses the exact approved
 * U06 Stitch v2 sidebar, workspace selector, header, account strip, and mobile
 * bottom navigation — zero legacy Obsidian Cyber-Glass sidebar/header/card.
 *
 * Preserves: CmdK, Publishing Quiescence, Dual-Theme (mounted-safe), VI/EN
 * locale switching, RBAC isAdmin link, and mobile safe-area insets.
 *
 * @module forest/dashboard/dashboard-shell
 */

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Link } from "@/navigation";
import { cn } from "@/seed/utils/cn";
import { ThemeToggle } from "@/forest/components/theme-toggle";
import { CmdKPalette } from "../components/cmd-k/cmd-k-palette";
import type { DashboardUserProps } from "./dashboard-nav-modules";

export interface PublishingQuiescenceSummary {
  readonly active: boolean;
  readonly known: boolean;
}

export interface DashboardShellProps {
  children: React.ReactNode;
  user?: DashboardUserProps;
  isAdmin?: boolean;
  isVi?: boolean;
  currentPath?: string;
  className?: string;
  enableCmdK?: boolean;
  publishingQuiescence?: PublishingQuiescenceSummary;
  bypassChromeOnDashboardIndex?: boolean;
}

interface StitchShellNavItem {
  readonly id: string;
  readonly href: string;
  readonly icon: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly match: (path: string) => boolean;
}

const STITCH_USER_NAV_ITEMS: readonly StitchShellNavItem[] = [
  {
    id: "dashboard",
    href: "/dashboard",
    icon: "dashboard",
    labelVi: "Tổng quan",
    labelEn: "Dashboard",
    match: (p) => /^\/(?:[a-z]{2}\/)?dashboard\/?$/.test(p),
  },
  {
    id: "video-studio",
    href: "/video-studio",
    icon: "movie_creation",
    labelVi: "Xưởng Video & Kèo ZAi",
    labelEn: "Video Studio",
    match: (p) =>
      p.includes("/video-studio") ||
      p.includes("/dashboard/niche-studio") ||
      p.includes("/dashboard/first-value"),
  },
  {
    id: "campaigns",
    href: "/dashboard/campaigns",
    icon: "campaign",
    labelVi: "Chiến dịch",
    labelEn: "Campaigns",
    match: (p) => p.includes("/dashboard/campaigns") || p.includes("/campaigns/"),
  },
  {
    id: "publishing",
    href: "/dashboard/approvals",
    icon: "send",
    labelVi: "Duyệt & Xuất bản",
    labelEn: "Publishing",
    match: (p) => p.includes("/dashboard/approvals") || p.includes("/dashboard/publish"),
  },
  {
    id: "analytics",
    href: "/dashboard/youtube/analytics",
    icon: "monitoring",
    labelVi: "Phân tích",
    labelEn: "Analytics",
    match: (p) => p.includes("/dashboard/youtube"),
  },
  {
    id: "monetization",
    href: "/dashboard/monetization",
    icon: "payments",
    labelVi: "Đối soát Hoa hồng ($)",
    labelEn: "Commission Reconciliation",
    match: (p) => p.includes("/dashboard/monetization") || p.includes("/dashboard/affiliate"),
  },
  {
    id: "settings",
    href: "/dashboard/settings",
    icon: "settings",
    labelVi: "Cài đặt BYOK",
    labelEn: "Settings",
    match: (p) =>
      p.includes("/dashboard/settings") ||
      p.includes("/settings/") ||
      p.includes("/setup"),
  },
  {
    id: "guides",
    href: "/dashboard/docs/runbooks",
    icon: "menu_book",
    labelVi: "Hướng dẫn & SOP",
    labelEn: "Guides",
    match: (p) => p.includes("/dashboard/docs") || p.includes("/guide"),
  },
];

const QUIESCENCE_TEXT_VI =
  "Hệ thống xuất bản đang tạm dừng an toàn. Các bài đăng đã lên lịch vẫn được giữ nguyên trạng thái an toàn và sẽ tự động tiếp tục khi mở lại.";
const QUIESCENCE_TEXT_EN =
  "Publishing dispatch is safely paused. Scheduled posts remain preserved and will resume automatically once publishing reopens.";

function shouldShowQuiescence(summary?: PublishingQuiescenceSummary): boolean {
  return Boolean(summary && (summary.active || !summary.known));
}

function getNextLocalePath(activePath: string, isVi: boolean): string {
  if (/^\/vi(?=\/|$)/.test(activePath)) {
    return activePath.replace(/^\/vi(?=\/|$)/, "/en") || "/en/dashboard";
  }
  if (/^\/en(?=\/|$)/.test(activePath)) {
    return activePath.replace(/^\/en(?=\/|$)/, "/vi") || "/vi/dashboard";
  }
  return `/${isVi ? "en" : "vi"}${activePath || "/dashboard"}`;
}

function DesktopSidebar({
  activePath,
  isAdmin,
  isVi,
  displayName,
  tierLabel,
}: {
  activePath: string;
  isAdmin: boolean;
  isVi: boolean;
  displayName: string;
  tierLabel: string;
}) {
  const isAdminActive = activePath.includes("/admin");
  return (
    <aside
      aria-label={isVi ? "Điều hướng không gian làm việc" : "Workspace navigation"}
      className="hidden lg:flex fixed left-0 top-0 h-full w-64 bg-[var(--st-surface-container-low)] z-40 flex-col pt-6 pb-8 border-r border-[var(--st-outline-variant)]/20"
    >
      <div className="px-6 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--st-primary-container)] flex items-center justify-center">
            <span
              className="material-symbols-outlined text-[var(--st-on-primary-container)] text-[20px]"
              aria-hidden="true"
            >
              neurology
            </span>
          </div>
          <span className="text-lg font-semibold text-[var(--st-on-surface)] tracking-tight">
            Sophia AI
          </span>
        </Link>
      </div>

      {/* Workspace Selector Pill */}
      <div className="px-4 mb-6">
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--st-surface-container)] border border-[var(--st-outline-variant)]/30 text-[var(--st-on-surface)]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="material-symbols-outlined text-[var(--st-primary)] text-[18px]"
              aria-hidden="true"
            >
              dns
            </span>
            <span className="text-sm font-medium truncate">
              {isVi ? "Không gian Sophia" : "Sophia Workspace"}
            </span>
          </div>
          <span
            className="material-symbols-outlined text-[var(--st-on-surface-variant)] text-[16px]"
            aria-hidden="true"
          >
            unfold_more
          </span>
        </div>
      </div>

      {/* Primary Stitch Navigation */}
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {STITCH_USER_NAV_ITEMS.map((item) => {
          const isActive = item.match(activePath);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "flex items-center px-3 py-2.5 rounded-xl bg-[var(--st-primary-container)] text-[var(--st-on-primary-container)] font-semibold transition-all"
                  : "flex items-center px-3 py-2.5 rounded-xl text-[var(--st-on-surface-variant)] hover:bg-[var(--st-surface-container-high)] hover:text-[var(--st-on-surface)] transition-all"
              }
            >
              <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
                {item.icon}
              </span>
              <span className="text-sm">{isVi ? item.labelVi : item.labelEn}</span>
            </Link>
          );
        })}
        {isAdmin && (
          <Link
            href="/admin"
            aria-current={isAdminActive ? "page" : undefined}
            className={
              isAdminActive
                ? "flex items-center px-3 py-2.5 rounded-xl bg-[var(--st-primary-container)] text-[var(--st-on-primary-container)] font-semibold transition-all"
                : "flex items-center px-3 py-2.5 rounded-xl text-[var(--st-on-surface-variant)] hover:bg-[var(--st-surface-container-high)] hover:text-[var(--st-on-surface)] transition-all"
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              shield_person
            </span>
            <span className="text-sm">{isVi ? "Quản trị" : "Admin"}</span>
          </Link>
        )}
      </nav>

      {/* Canonical Stitch Account Strip */}
      <div className="px-4 pt-4 border-t border-[var(--st-outline-variant)]/20">
        <Link href="/dashboard/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[var(--st-surface-container-high)] transition-colors">
          <div className="w-8 h-8 rounded-full bg-[var(--st-primary)] flex items-center justify-center shrink-0">
            <span
              className="material-symbols-outlined text-[var(--st-on-primary)] text-[18px]"
              aria-hidden="true"
            >
              person
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[var(--st-on-surface)] truncate">{displayName}</p>
            <p className="font-mono text-[11px] text-[var(--st-on-surface-variant)] truncate uppercase">
              {tierLabel}
            </p>
          </div>
        </Link>
      </div>
    </aside>
  );
}

function MobileDrawer({
  activePath,
  isVi,
  onClose,
}: {
  activePath: string;
  isVi: boolean;
  onClose: () => void;
}) {
  return (
    <div
      data-testid="mobile-drawer-backdrop"
      className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <aside
        data-testid="mobile-drawer"
        className="w-72 max-w-[85vw] h-full bg-[var(--st-surface-container-low)] border-r border-[var(--st-outline-variant)]/20 flex flex-col pt-6 pb-8 px-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-2 mb-6">
          <Link href="/dashboard" onClick={onClose} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--st-primary-container)] flex items-center justify-center">
              <span className="material-symbols-outlined text-[var(--st-on-primary-container)] text-[20px]" aria-hidden="true">
                neurology
              </span>
            </div>
            <span className="text-lg font-semibold text-[var(--st-on-surface)]">Sophia AI</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? "Đóng menu" : "Close menu"}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--st-on-surface-variant)] hover:bg-[var(--st-surface-container-high)]"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {STITCH_USER_NAV_ITEMS.map((item) => {
            const isActive = item.match(activePath);
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={
                  isActive
                    ? "flex items-center px-3 py-3 rounded-xl bg-[var(--st-primary-container)] text-[var(--st-on-primary-container)] font-semibold"
                    : "flex items-center px-3 py-3 rounded-xl text-[var(--st-on-surface-variant)] hover:bg-[var(--st-surface-container-high)]"
                }
              >
                <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">{item.icon}</span>
                <span className="text-sm">{isVi ? item.labelVi : item.labelEn}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}

function DashboardTopBar({
  isVi,
  enableCmdK,
  onOpenDrawer,
  onOpenCmdK,
  onToggleLocale,
}: {
  isVi: boolean;
  enableCmdK: boolean;
  onOpenDrawer: () => void;
  onOpenCmdK: () => void;
  onToggleLocale: () => void;
}) {
  return (
    <header className="sticky top-0 h-16 bg-[var(--st-surface,var(--background))]/85 backdrop-blur-xl z-30 flex items-center justify-between px-4 sm:px-6 lg:px-8 border-b border-[var(--st-outline-variant)]/20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          data-testid="mobile-drawer-trigger"
          onClick={onOpenDrawer}
          aria-label={isVi ? "Mở menu" : "Open menu"}
          className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--st-surface-container)] text-[var(--st-on-surface-variant)]"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
        </button>
        {enableCmdK && (
          <button
            type="button"
            data-testid="dashboard-cmdk-trigger"
            onClick={onOpenCmdK}
            className="flex items-center gap-2 bg-[var(--st-surface-container)] px-3 py-1.5 rounded-xl border border-[var(--st-outline-variant)]/30 text-[var(--st-on-surface-variant)] hover:text-[var(--st-on-surface)] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">search</span>
            <span className="text-sm hidden sm:inline">
              {isVi ? "Tìm nhanh (⌘K)" : "Quick search (⌘K)"}
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggleLocale}
          aria-label="Toggle language"
          className="h-9 px-3 rounded-xl bg-[var(--st-surface-container)] hover:bg-[var(--st-surface-container-high)] border border-[var(--st-outline-variant)]/30 text-xs font-mono font-semibold text-[var(--st-on-surface)] transition-colors"
        >
          {isVi ? "VI" : "EN"}
        </button>
        <ThemeToggle />
        <Link
          href="/dashboard/settings"
          aria-label={isVi ? "Cài đặt tài khoản" : "Account settings"}
          className="w-9 h-9 rounded-xl bg-[var(--st-surface-container)] hover:bg-[var(--st-surface-container-high)] flex items-center justify-center text-[var(--st-on-surface-variant)] transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">notifications</span>
        </Link>
      </div>
    </header>
  );
}

function MobileBottomNav({
  activePath,
  isVi,
  onOpenDrawer,
}: {
  activePath: string;
  isVi: boolean;
  onOpenDrawer: () => void;
}) {
  return (
    <nav
      aria-label={isVi ? "Điều hướng chính di động" : "Mobile primary navigation"}
      className="fixed bottom-0 inset-x-0 z-40 flex lg:hidden items-center justify-around border-t border-[var(--st-outline-variant)]/20 bg-[var(--st-surface,var(--background))]/95 backdrop-blur-xl px-2 pt-1.5 pb-safe"
    >
      {STITCH_USER_NAV_ITEMS.slice(0, 4).map((item) => {
        const isActive = item.match(activePath);
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-semibold bg-[var(--st-primary-container)] text-[var(--st-on-primary-container)]"
                : "inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-[var(--st-on-surface-variant)]"
            }
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{item.icon}</span>
            <span className="max-w-[68px] truncate">{isVi ? item.labelVi : item.labelEn}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onOpenDrawer}
        className="inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-[var(--st-on-surface-variant)]"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">menu</span>
        <span>{isVi ? "Thêm" : "More"}</span>
      </button>
    </nav>
  );
}

export function DashboardShell({
  children,
  user,
  isAdmin = false,
  isVi = false,
  currentPath,
  className,
  enableCmdK = false,
  publishingQuiescence,
  bypassChromeOnDashboardIndex = false,
}: DashboardShellProps) {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isCmdKOpen, setIsCmdKOpen] = useState(false);
  const cmdKOpenerRef = useRef<HTMLElement | null>(null);
  const pathnameFromHook = usePathname();
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const stitchEnvelope = mounted && resolvedTheme === "light" ? "mkt-light" : "mkt-dark";
  const activePath = currentPath || pathnameFromHook || "";
  const isStitchSelfShelledRoute =
    /^\/(?:[a-z]{2}\/)?dashboard(?:\/(?:first-value|youtube\/(?:strategy|calendar|scripts)|publish\/queue|monetization|settings))?\/?$/.test(
      activePath,
    );
  const showQuiescenceBanner = shouldShowQuiescence(publishingQuiescence);
  const quiescenceText = isVi ? QUIESCENCE_TEXT_VI : QUIESCENCE_TEXT_EN;

  const handleOpenCmdK = () => {
    cmdKOpenerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setIsCmdKOpen(true);
  };

  const handleCmdKOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !cmdKOpenerRef.current) {
      cmdKOpenerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    setIsCmdKOpen(nextOpen);
    if (!nextOpen) {
      const opener = cmdKOpenerRef.current;
      cmdKOpenerRef.current = null;
      if (opener && opener !== document.body && opener.isConnected) {
        requestAnimationFrame(() => opener.focus());
      }
    }
  };

  const handleToggleLocale = () => {
    router.push(getNextLocalePath(activePath, isVi));
  };

  if (bypassChromeOnDashboardIndex && isStitchSelfShelledRoute) {
    return (
      <>
        {enableCmdK && (
          <CmdKPalette
            isAdmin={isAdmin}
            open={isCmdKOpen}
            onOpenChange={handleCmdKOpenChange}
          />
        )}
        {showQuiescenceBanner && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
              {quiescenceText}
            </div>
          </div>
        )}
        {children}
      </>
    );
  }

  const displayName = user?.name || user?.email || (isVi ? "Nhà Sáng Lập Sophia" : "Sophia Founder");
  const tierLabel = user?.tier || "PRO";

  return (
    <div
      data-stitch-envelope={stitchEnvelope}
      data-stitch-shell="canonical-user-shell"
      className={cn(
        "stitch-v2-scope min-h-dvh bg-[var(--st-background,var(--background))] text-[var(--st-on-surface,var(--foreground))] font-sans antialiased flex",
        className,
      )}
    >
      <DesktopSidebar
        activePath={activePath}
        isAdmin={isAdmin}
        isVi={isVi}
        displayName={displayName}
        tierLabel={tierLabel}
      />

      {isMobileDrawerOpen && (
        <MobileDrawer
          activePath={activePath}
          isVi={isVi}
          onClose={() => setIsMobileDrawerOpen(false)}
        />
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-h-dvh min-w-0 lg:pl-64">
        <DashboardTopBar
          isVi={isVi}
          enableCmdK={enableCmdK}
          onOpenDrawer={() => setIsMobileDrawerOpen(true)}
          onOpenCmdK={handleOpenCmdK}
          onToggleLocale={handleToggleLocale}
        />

        {enableCmdK && (
          <CmdKPalette
            isAdmin={isAdmin}
            open={isCmdKOpen}
            onOpenChange={handleCmdKOpenChange}
          />
        )}

        {/* Page Content Viewport */}
        <main
          id="main-content"
          className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8 max-w-[1600px] w-full mx-auto"
        >
          {showQuiescenceBanner && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
            >
              {quiescenceText}
            </div>
          )}
          {children}
        </main>

        <MobileBottomNav
          activePath={activePath}
          isVi={isVi}
          onOpenDrawer={() => setIsMobileDrawerOpen(true)}
        />
      </div>
    </div>
  );
}
