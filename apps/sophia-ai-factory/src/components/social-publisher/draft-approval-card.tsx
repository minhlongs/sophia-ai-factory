/**
 * Draft Approval Card Component
 * Card for 1-click video publishing approval.
 *
 * Layer: UI Component | File size: < 200 LOC | Zero :any
 * @module components/social-publisher/draft-approval-card
 */

'use client';

import React, { useState } from 'react';
import type { StoredPublishJob } from '@/land/social/publish-job-store';
import { Play } from 'lucide-react';
import {
  DraftApproveButton,
  DraftPlatformBadge,
} from './draft-approval-card-parts';
import type { SocialPublisherLocale } from './social-publisher-types';

export interface DraftApprovalCardProps {
  locale?: SocialPublisherLocale;
  draft: StoredPublishJob;
  onApprove: (jobId: string) => Promise<boolean>;
  onPreview?: (draft: StoredPublishJob) => void;
}

export function DraftApprovalCard({
  locale = 'vi',
  draft,
  onApprove,
  onPreview,
}: DraftApprovalCardProps) {
  const isVi = locale === 'vi';
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);

  const handleApprove = async () => {
    if (approving || approved) return;
    setApproving(true);
    try {
      const ok = await onApprove(draft.id);
      if (ok) setApproved(true);
    } finally {
      setApproving(false);
    }
  };

  const dateLocale = isVi ? 'vi-VN' : 'en-US';
  const formattedDate = new Date(draft.createdAt).toLocaleDateString(dateLocale, {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });

  return (
    <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-col justify-between gap-3 hover:border-outline-variant/50 transition-colors font-body">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <DraftPlatformBadge platform={draft.platform} />
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-secondary-container text-on-secondary-container">
              {isVi ? 'Đã xác thực' : 'Verified'}
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-mono">{formattedDate}</span>
        </div>

        <h4 className="font-headline text-sm font-bold text-on-surface line-clamp-1">
          {draft.title}
        </h4>

        {draft.description && (
          <p className="text-xs text-on-surface-variant line-clamp-2">{draft.description}</p>
        )}

        {draft.tags && draft.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {draft.tags.slice(0, 4).map((tag, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 text-[10px] rounded-full bg-surface-container-high text-on-surface-variant"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/25">
        {onPreview && (
          <button
            type="button"
            onClick={() => onPreview(draft)}
            className="flex-1 min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold bg-surface-container-high hover:bg-surface-container text-on-surface flex items-center justify-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isVi ? 'Xem trước' : 'Preview'}</span>
          </button>
        )}

        <DraftApproveButton
          locale={locale}
          approving={approving}
          approved={approved}
          onClick={() => {
            void handleApprove();
          }}
        />
      </div>
    </div>
  );
}
