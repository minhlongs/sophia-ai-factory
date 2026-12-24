import React from 'react';
import { Link } from '@/navigation';

export interface DashboardSubnavItem {
  readonly id: string;
  readonly href: string;
  readonly labelVi: string;
  readonly labelEn: string;
}

export interface DashboardSubnavPillsProps {
  items: readonly DashboardSubnavItem[];
  activeId: string;
  isVi: boolean;
  ariaLabelVi: string;
  ariaLabelEn: string;
}

export const MONETIZATION_SUBNAV_ITEMS: readonly DashboardSubnavItem[] = [
  {
    id: 'monetization',
    href: '/dashboard/monetization',
    labelVi: 'Sổ cái & Doanh thu',
    labelEn: 'Ledger & Revenue',
  },
  {
    id: 'affiliates',
    href: '/dashboard/affiliates',
    labelVi: 'Đối soát $ Trực Tiếp Hãng SaaS',
    labelEn: 'Direct SaaS $ Reconciliation',
  },
];

export const PUBLISHING_SUBNAV_ITEMS: readonly DashboardSubnavItem[] = [
  {
    id: 'approvals',
    href: '/dashboard/approvals',
    labelVi: 'Duyệt chiến dịch',
    labelEn: 'Campaign Approvals',
  },
  {
    id: 'publish-queue',
    href: '/dashboard/publish/queue',
    labelVi: 'Hàng đợi xuất bản',
    labelEn: 'Publish Queue',
  },
];

export function DashboardSubnavPills({
  items,
  activeId,
  isVi,
  ariaLabelVi,
  ariaLabelEn,
}: DashboardSubnavPillsProps) {
  return (
    <nav
      aria-label={isVi ? ariaLabelVi : ariaLabelEn}
      className="mb-6 flex flex-wrap items-center gap-2 border-b border-[var(--st-outline-variant)]/20 pb-3"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={
              isActive
                ? 'inline-flex min-h-[44px] items-center rounded-xl bg-[var(--st-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--st-on-primary-container)] shadow-sm transition-colors'
                : 'inline-flex min-h-[44px] items-center rounded-xl bg-[var(--st-surface-container)] px-4 py-2 text-xs font-medium text-[var(--st-on-surface-variant)] border border-[var(--st-outline-variant)]/25 hover:bg-[var(--st-surface-container-high)] hover:text-[var(--st-on-surface)] transition-colors'
            }
          >
            {isVi ? item.labelVi : item.labelEn}
          </Link>
        );
      })}
    </nav>
  );
}
