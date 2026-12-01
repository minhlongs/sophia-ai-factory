/**
 * Draft Approval Queue Component
 * Renders the 1-click video publishing approval queue.
 *
 * Layer: UI Component | File size: < 200 LOC | Zero :any
 * @module components/social-publisher/draft-approval-queue
 */

'use client';

import React, { useState } from 'react';
import type { StoredPublishJob } from '@/land/social/publish-job-store';
import { DraftApprovalCard } from './draft-approval-card';
import { RefreshCw, Layers, CheckCircle2 } from 'lucide-react';
import type { SocialPublisherLocale } from './social-publisher-types';

export interface DraftApprovalQueueProps {
  locale?: SocialPublisherLocale;
  drafts: StoredPublishJob[];
  onApproveDraft: (jobId: string) => Promise<boolean>;
  onPreviewDraft?: (draft: StoredPublishJob) => void;
  onRefresh?: () => Promise<void>;
}

export function DraftApprovalQueue({
  locale = 'vi',
  drafts: initialDrafts,
  onApproveDraft,
  onPreviewDraft,
  onRefresh,
}: DraftApprovalQueueProps) {
  const isVi = locale === 'vi';
  const [drafts, setDrafts] = useState<StoredPublishJob[]>(initialDrafts);
  const [refreshing, setRefreshing] = useState(false);

  React.useEffect(() => {
    setDrafts(initialDrafts);
  }, [initialDrafts]);

  const handleApprove = async (jobId: string): Promise<boolean> => {
    const success = await onApproveDraft(jobId);
    if (success) {
      setTimeout(() => {
        setDrafts((prev) => prev.filter((d) => d.id !== jobId));
      }, 800);
    }
    return success;
  };

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const refreshLabel = isVi ? 'Làm mới hàng chờ' : 'Refresh queue';

  return (
    <div className="space-y-4 p-5 rounded-xl bg-surface-container border border-outline-variant/25 font-body">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-secondary" aria-hidden="true" />
          <h3 className="font-headline text-sm font-bold text-on-surface">
            {isVi ? 'Hàng chờ duyệt bản nháp' : 'Draft Approval Queue'}
          </h3>
          <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-tertiary-container text-on-tertiary-container">
            {drafts.length}
          </span>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label={refreshLabel}
            title={refreshLabel}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {drafts.length === 0 ? (
        <div className="py-8 px-4 text-center rounded-xl border border-dashed border-outline-variant/25 bg-surface-container-low flex flex-col items-center justify-center gap-2">
          <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-on-surface">
              {isVi ? 'Không có bản nháp nào đang chờ duyệt' : 'No drafts awaiting approval'}
            </p>
            <p className="text-[11px] text-on-surface-variant">
              {isVi
                ? 'Tất cả video đã được duyệt hoặc lên lịch đăng.'
                : 'All generated videos have been approved or scheduled.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {drafts.map((draft) => (
            <DraftApprovalCard
              key={draft.id}
              locale={locale}
              draft={draft}
              onApprove={handleApprove}
              onPreview={onPreviewDraft}
            />
          ))}
        </div>
      )}
    </div>
  );
}
