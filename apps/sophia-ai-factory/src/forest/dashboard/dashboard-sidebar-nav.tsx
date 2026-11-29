"use client";

/**
 * Canonical Dashboard Sidebar Navigation Component
 * Layer: forest/dashboard (Infrastructure Orchestrators & UI)
 *
 * Implements the Obsidian Cyber-Glass dashboard navigation featuring:
 * 1. 15 canonical Sophia AI Factory modules (including SOPs & Challenges)
 * 2. MASTER-tier conditional SOP Creator navigation item
 * 3. Active route glows and electric indigo accent indicators
 * 4. User profile card with tier badge, quota bar, and upgrade CTA
 * 5. Responsive mobile drawer navigation (< 768px viewport)
 * 6. Conditional admin operator links when isAdmin=true
 *
 * @module forest/dashboard/dashboard-sidebar-nav
 */

import React from "react";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Sparkles, Send, Megaphone, Settings } from "lucide-react";
import { Link } from "@/navigation";
import { cn } from "@/seed/utils/cn";
import {
  SOPHIA_NAV_MODULES,
  type DashboardNavModule,
  type DashboardUserProps,
  type DashboardSidebarNavProps,
} from "./dashboard-nav-modules";
import { DashboardUserCard } from "./dashboard-user-card";
import { DashboardNavItems } from "./dashboard-nav-items";
import { DashboardMobileDrawer } from "./dashboard-mobile-drawer";

export {
  SOPHIA_NAV_MODULES,
  type DashboardNavModule,
  type DashboardUserProps,
  type DashboardSidebarNavProps,
};

export function DashboardSidebarNav({
  currentPath,
  isAdmin = false,
  isVi = false,
  user = {
    name: "Sophia Founder",
    email: "founder@sophia.ai",
    tier: "PRO",
    quotaUsagePercent: 0,
    quotaUsed: 0,
    quotaTotal: 1000,
  },
  isMobileOpen = false,
  onCloseMobile,
  className,
}: DashboardSidebarNavProps) {
  const pathnameFromHook = usePathname();
  const rawPathname = currentPath || pathnameFromHook || "/dashboard";
  const userTier = (user.tier || "PRO").toUpperCase();

  return (
    <>
      {/* M3 Medium (600px–1023px) 80px Navigation Rail */}
      <aside
        aria-label={isVi ? "Thanh điều hướng rút gọn" : "Compact navigation rail"}
        className="hidden sm:flex lg:hidden flex-col items-center w-[80px] shrink-0 h-screen sticky top-0 bg-[var(--md-sys-color-surface-container-lowest)] border-r border-border z-30 py-3 gap-2 select-none"
      >
        <Link
          href="/dashboard"
          aria-label="Sophia AI Factory"
          className="w-10 h-10 mb-2 rounded-xl bg-primary text-primary-foreground border border-primary/25 flex items-center justify-center font-bold shadow-sm shrink-0"
        >
          S
        </Link>
        {[
          { href: "/dashboard", icon: LayoutDashboard, label: isVi ? "Hôm nay" : "Today", match: rawPathname.endsWith("/dashboard") },
          { href: "/dashboard/first-value", icon: Sparkles, label: isVi ? "Studio" : "Studio", match: rawPathname.includes("/first-value") },
          { href: "/dashboard/campaigns", icon: Megaphone, label: isVi ? "Chiến dịch" : "Campaigns", match: rawPathname.includes("/campaigns") },
          { href: "/dashboard/publish/queue", icon: Send, label: isVi ? "Phân phối" : "Queue", match: rawPathname.includes("/publish/queue") },
          { href: "/dashboard/settings", icon: Settings, label: isVi ? "Cài đặt" : "Settings", match: rawPathname.includes("/settings") },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.match ? "page" : undefined}
              className="flex min-h-[48px] w-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground aria-[current=page]:bg-primary/15 aria-[current=page]:text-primary"
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </aside>

      {/* M3 Expanded+ (>=1024px) Persistent 240px Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col w-[240px] shrink-0 h-screen sticky top-0 bg-[var(--md-sys-color-surface-container-lowest)] border-r border-border z-30 select-none",
          className
        )}
      >
        <Link
          href="/dashboard"
          className="h-16 px-4 border-b border-border flex items-center gap-3 shrink-0 hover:bg-muted/40 transition-colors"
        >
          <div className="w-8 h-8 rounded-xl bg-primary text-primary-foreground border border-primary/25 flex items-center justify-center font-bold shadow-sm shrink-0">
            S
          </div>
          <div className="min-w-0 flex-1 truncate">
            <h2 className="text-sm font-bold text-foreground tracking-tight truncate">Sophia AI Factory</h2>
            <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest truncate">
              {isVi ? "Xưởng Video AI" : "AI Video Studio"}
            </p>
          </div>
        </Link>

        <DashboardNavItems
          currentPath={rawPathname}
          isAdmin={isAdmin}
          isVi={isVi}
          userTier={userTier}
          onCloseMobile={onCloseMobile}
        />
        <DashboardUserCard user={user} isVi={isVi} onCloseMobile={onCloseMobile} />
      </aside>

      {/* Mobile Drawer (< 768px) */}
      {isMobileOpen && (
        <DashboardMobileDrawer
          rawPathname={rawPathname}
          isAdmin={isAdmin}
          isVi={isVi}
          userTier={userTier}
          user={user}
          onCloseMobile={onCloseMobile}
          className={className}
        />
      )}
    </>
  );
}
