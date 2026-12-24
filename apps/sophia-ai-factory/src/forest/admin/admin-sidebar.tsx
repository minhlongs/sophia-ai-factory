"use client";

/**
 * Admin Sidebar Navigation Component
 * Layer: forest/admin (Infrastructure Orchestrators & UI; imports from @/seed)
 *
 * Provides the dedicated operator sidebar navigation for /admin/* pages,
 * including the Handover Console (/admin/handover).
 *
 * @module forest/admin/admin-sidebar
 */

import { Link } from "@/navigation";
import { usePathname } from "next/navigation";
import { cn } from '@/seed/utils/cn';
import {
  LayoutDashboard,
  ShieldCheck,
  Flag,
  Settings,
  Users,
  LogOut,
  Key,
  KeyRound,
  Wallet,
  TrendingUp,
  Bot,
  Briefcase,
  Calculator,
  FileSearch,
  GlobeLock,
} from "lucide-react";

export const ADMIN_SIDEBAR_NAVIGATION = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Autonomous Ops", href: "/admin/autonomous", icon: Bot },
  { name: "Enterprise Deals", href: "/admin/deals", icon: Briefcase },
  { name: "Growth Analytics", href: "/admin/growth-analytics", icon: TrendingUp },
  { name: "Unit Economics", href: "/admin/unit-economics", icon: Calculator },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Handover Console", href: "/admin/handover", icon: ShieldCheck },
  { name: "Affiliate Payouts", href: "/admin/affiliate-payouts", icon: Wallet },
  { name: "Audit Vault", href: "/admin/audit-vault", icon: FileSearch },
  { name: "Geo-Block Guard", href: "/admin/geo-block", icon: GlobeLock },
  { name: "Key Rotation", href: "/dashboard/admin/byok-rotation", icon: KeyRound },
  { name: "Monitoring", href: "/dashboard/admin/monitoring", icon: Flag },
  { name: "SOP Reviews", href: "/dashboard/admin/sop-reviews", icon: Key },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
] as const;

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-card border-r border-border flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <h1 className="text-xl font-bold text-primary">
          Sophia Admin
        </h1>
        <p className="text-xs text-muted-foreground mt-1">Internal Dashboard</p>
      </div>

      {/* Navigation */}
      <nav aria-label="Admin navigation" className="flex-1 p-4">
        <ul className="space-y-1">
          {ADMIN_SIDEBAR_NAVIGATION.map((item) => {
            const isActive = pathname === item.href;
            return (
              <li key={item.name}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-all",
                    isActive
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <button
          type="button"
          onClick={() => {
            void import("@/seed/auth/better-auth-client")
              .then(({ authClient }) => authClient.signOut())
              .finally(() => {
                window.location.href = "/login";
              });
          }}
          className="flex items-center gap-3 px-4 py-3 w-full text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-all"
        >
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Logout</span>
        </button>
      </div>
    </aside>
  );
}
