'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { ShieldCheck, Clock, LifeBuoy, Loader2 } from 'lucide-react';
import type { AccountOwnershipDetails } from '@/land/account/ownership-management';

export interface OwnershipSupportCardProps {
  details: AccountOwnershipDetails | null;
  supportLoading: boolean;
  onToggleSupport: () => void;
}

export function OwnershipSupportCard({
  details,
  supportLoading,
  onToggleSupport,
}: OwnershipSupportCardProps) {
  const locale = useLocale();
  const isVi = locale === 'vi';

  return (
    <section className="bg-surface-container rounded-2xl p-6 shadow-sm border border-outline-variant/25">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-outline-variant/25">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-lg font-bold text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              {details?.orgName || (isVi ? 'Không gian làm việc' : 'Workspace')}
            </h3>
            {details?.isOwner && (
              <span className="bg-primary/15 text-primary border border-primary/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                {isVi ? 'Chủ sở hữu' : 'Organization Owner'}
              </span>
            )}
          </div>
          <p className="text-xs text-on-surface-variant font-mono">
            {isVi ? 'Mã không gian:' : 'ID:'} {details?.orgId}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSupport}
            disabled={supportLoading || !details?.isOwner}
            className={`min-h-[44px] text-xs px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 border disabled:opacity-50 ${
              details?.supportAccess.enabled
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/25'
                : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface border-outline-variant/25'
            }`}
          >
            {supportLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LifeBuoy className="w-4 h-4" />
            )}
            {supportLoading
              ? isVi
                ? 'Đang cập nhật…'
                : 'Updating…'
              : details?.supportAccess.enabled
                ? isVi
                  ? 'Thu hồi quyền hỗ trợ'
                  : 'Revoke Support Access'
                : isVi
                  ? 'Cấp quyền hỗ trợ Sophia (24h)'
                  : 'Allow Sophia Support (24h)'}
          </button>
        </div>
      </div>

      {details?.supportAccess.enabled && (
        <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs font-mono text-amber-700 dark:text-amber-400 flex items-center gap-2">
          <Clock className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>
            {isVi ? 'Đã cấp quyền hỗ trợ đến ' : 'Support access granted until '}
            {details.supportAccess.expiresAt
              ? new Date(details.supportAccess.expiresAt).toLocaleString(
                  isVi ? 'vi-VN' : 'en-US',
                )
              : isVi
                ? '24 giờ'
                : '24 hours'}
            .
          </span>
        </div>
      )}
    </section>
  );
}
