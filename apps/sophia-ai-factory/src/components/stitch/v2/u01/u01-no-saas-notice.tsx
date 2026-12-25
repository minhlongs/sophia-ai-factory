'use client';

import { Link } from '@/navigation';
import type { U01NoSaasNotice } from './u01-contract';

interface U01NoSaasNoticeCardProps {
  notice?: U01NoSaasNotice;
  compact?: boolean;
}

export function U01NoSaasNoticeCard({ notice, compact = false }: U01NoSaasNoticeCardProps) {
  if (!notice) return null;

  return (
    <aside
      aria-label={notice.title}
      className={
        compact
          ? 'bg-surface-container-high/80 border border-outline-variant/30 rounded-2xl p-4 space-y-3 mb-4'
          : 'bg-surface-container-high/80 border border-outline-variant/30 rounded-2xl p-5 space-y-3'
      }
      data-testid="u01-nosaas-notice"
    >
      <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
        <span className="material-symbols-outlined text-base">verified_user</span>
        <span>{notice.badge}</span>
      </div>
      <div className="space-y-1">
        <p className="font-headline text-sm font-semibold text-on-surface">{notice.title}</p>
        <p className="text-xs text-on-surface-variant leading-relaxed">{notice.description}</p>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        {notice.quickLinks.map((link, idx) => (
          <Link
            key={link.id}
            className={
              idx === 0
                ? 'min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors'
                : 'min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-full bg-surface-container text-on-surface text-xs font-medium border border-outline-variant/30 hover:bg-surface-container-low transition-colors'
            }
            href={link.href}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </aside>
  );
}
