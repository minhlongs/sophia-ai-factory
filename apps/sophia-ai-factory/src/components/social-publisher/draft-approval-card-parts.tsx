/**
 * Platform Badge and Approve Action Button for DraftApprovalCard.
 *
 * Layer: UI Component
 * @module components/social-publisher/draft-approval-card-parts
 */

'use client';

import React from 'react';
import type { StoredPublishJob } from '@/land/social/publish-job-store';
import { CheckCircle2, Loader2, Sparkles, Youtube, Video, Instagram } from 'lucide-react';
import type { SocialPublisherLocale } from './social-publisher-types';

export function DraftPlatformBadge({ platform }: { platform: StoredPublishJob['platform'] }) {
  switch (platform) {
    case 'YOUTUBE_SHORTS':
      return (
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-error-container text-on-error-container inline-flex items-center gap-1">
          <Youtube className="w-3 h-3" aria-hidden="true" /> YouTube Shorts
        </span>
      );
    case 'TIKTOK_V2':
      return (
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-secondary-container text-on-secondary-container inline-flex items-center gap-1">
          <Video className="w-3 h-3" aria-hidden="true" /> TikTok
        </span>
      );
    case 'INSTAGRAM_REELS':
      return (
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-tertiary-container text-on-tertiary-container inline-flex items-center gap-1">
          <Instagram className="w-3 h-3" aria-hidden="true" /> Instagram Reels
        </span>
      );
    default:
      return null;
  }
}

export function DraftApproveButton({
  locale = 'vi',
  approving,
  approved,
  onClick,
}: {
  locale?: SocialPublisherLocale;
  approving: boolean;
  approved: boolean;
  onClick: () => void;
}) {
  const isVi = locale === 'vi';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={approving || approved}
      className={`flex-1 min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
        approved
          ? 'bg-secondary-container text-on-secondary-container cursor-default'
          : 'bg-primary-container hover:bg-primary-container/90 text-on-primary-container disabled:opacity-50'
      }`}
    >
      {approving ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          <span>{isVi ? 'Đang duyệt...' : 'Approving...'}</span>
        </>
      ) : approved ? (
        <>
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isVi ? 'Đã duyệt' : 'Approved'}</span>
        </>
      ) : (
        <>
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isVi ? 'Duyệt ngay' : 'Approve'}</span>
        </>
      )}
    </button>
  );
}
