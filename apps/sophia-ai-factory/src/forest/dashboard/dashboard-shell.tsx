"use client";

/**
 * Obsidian Cyber-Glass Dashboard Shell Component
 * Layer: forest/dashboard (Infrastructure Orchestrators & UI; imports from @/seed)
 *
 * Orchestrates:
 * 1. Canonical DashboardSidebarNav (desktop persistent + mobile drawer)
 * 2. Obsidian TopBar with search, notifications, locale switch, and user profile
 * 3. Responsive main content wrapper with proper topbar & sidebar padding
 *
 * @module forest/dashboard/dashboard-shell
 */

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { LayoutDashboard, Sparkles, Send, Menu } from "lucide-react";
import { Link } from "@/navigation";
import { cn } from "@/seed/utils/cn";
import { DashboardSidebarNav, type DashboardUserProps } from "./dashboard-sidebar-nav";
import { DashboardTopBar } from "./dashboard-topbar";
import { CmdKPalette } from "../components/cmd-k/cmd-k-palette";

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
        {publishingQuiescence && (publishingQuiescence.active || !publishingQuiescence.known) && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
              {isVi
                ? "Hệ thống xuất bản đang tạm dừng an toàn. Các bài đăng đã lên lịch vẫn được giữ nguyên trạng thái an toàn và sẽ tự động tiếp tục khi mở lại."
                : "Publishing dispatch is safely paused. Scheduled posts remain preserved and will resume automatically once publishing reopens."}
            </div>
          </div>
        )}
        {children}
      </>
    );
  }

  return (
    <div
      data-stitch-envelope={stitchEnvelope}
      className={cn(
        "stitch-v2-scope min-h-dvh bg-[var(--st-background,var(--background))] text-[var(--st-on-surface,var(--foreground))] flex",
        className,
      )}
    >
      {/* Canonical Sidebar Navigation (Desktop & Mobile Drawer) */}
      <DashboardSidebarNav
        currentPath={currentPath}
        isAdmin={isAdmin}
        isVi={isVi}
        user={user}
        isMobileOpen={isMobileDrawerOpen}
        onCloseMobile={() => setIsMobileDrawerOpen(false)}
      />

      {/* Main Content Area (2026 240px Sticky Rail + 64px Sticky TopBar) */}
      <div className="flex-1 flex flex-col min-h-dvh min-w-0">
        {/* Executive TopBar */}
        <DashboardTopBar
          onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
          onOpenCmdK={enableCmdK ? handleOpenCmdK : undefined}
          unreadNotificationCount={0}
          user={user}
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
          className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-6 max-w-[1600px] w-full mx-auto"
        >
          {publishingQuiescence && (publishingQuiescence.active || !publishingQuiescence.known) && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
            >
              {isVi
                ? "Hệ thống xuất bản đang tạm dừng an toàn. Các bài đăng đã lên lịch vẫn được giữ nguyên trạng thái an toàn và sẽ tự động tiếp tục khi mở lại."
                : "Publishing dispatch is safely paused. Scheduled posts remain preserved and will resume automatically once publishing reopens."}
            </div>
          )}
          {children}
        </main>

        {/* M3 Compact (<600px) Bottom Navigation Bar — Real OPC Destinations */}
        <nav
          aria-label={isVi ? "Điều hướng chính di động" : "Mobile primary navigation"}
          className="fixed bottom-0 inset-x-0 z-30 flex sm:hidden items-center justify-around border-t border-border bg-[var(--md-sys-color-surface-container-lowest)]/95 backdrop-blur px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        >
          <Link
            href="/dashboard"
            aria-current={activePath.endsWith("/dashboard") ? "page" : undefined}
            className="inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-muted-foreground hover:text-foreground aria-[current=page]:bg-primary/15 aria-[current=page]:text-primary"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>{isVi ? "Hôm nay" : "Today"}</span>
          </Link>
          <Link
            href="/dashboard/first-value"
            aria-current={activePath.includes("/first-value") ? "page" : undefined}
            className="inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-muted-foreground hover:text-foreground aria-[current=page]:bg-primary/15 aria-[current=page]:text-primary"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{isVi ? "Tạo video" : "Studio"}</span>
          </Link>
          <Link
            href="/dashboard/publish/queue"
            aria-current={activePath.includes("/publish/queue") ? "page" : undefined}
            className="inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-muted-foreground hover:text-foreground aria-[current=page]:bg-primary/15 aria-[current=page]:text-primary"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{isVi ? "Phân phối" : "Queue"}</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="inline-flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span>{isVi ? "Thêm" : "More"}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

export default DashboardShell;
