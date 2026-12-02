'use client';

import React from 'react';
import { Shield, RefreshCw, Loader2, MessageCircle } from 'lucide-react';
import { Button } from '@/seed/components/ui/button';
import { cn } from '@/tree/components/setup-wizard/wizard-stepper';
import { type PublishJob, STATUS_CONFIG } from './types';

export interface QueueTableRowProps {
  job: PublishJob;
  locale: string;
  approvingJobId: string | null;
  retryingJobId?: string | null;
  onApprove: (id: string) => void;
  onRetry: (id: string) => void;
  t: (key: string) => string;
}

export function formatPublishQueueDate(timestamp: number, locale: string): string {
  return new Date(timestamp * 1000).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPublishTarget(target: string): string {
  if (target.startsWith('wa:')) {
    return target.replace('wa:', '+');
  }
  return target;
}

export function QueueTableRow({
  job,
  locale,
  approvingJobId,
  retryingJobId = null,
  onApprove,
  onRetry,
  t,
}: QueueTableRowProps) {
  const statusConfig = STATUS_CONFIG[job.status] ?? STATUS_CONFIG.pending;
  const fallbackLabel = locale === 'vi' ? statusConfig.labelVi : statusConfig.label;
  const translatedStatus =
    job.status === 'uploading' || job.status === 'processing' || job.status === 'live'
      ? fallbackLabel
      : (t(`status.${job.status}`) || fallbackLabel);
  const isApproving = approvingJobId === job.id;
  const isRetrying = retryingJobId === job.id;

  return (
    <tr className="hover:bg-surface-container-low/60 transition-colors">
      <td className="px-4 py-4">
        <div>
          <p className="font-medium text-on-surface truncate max-w-xs">
            {job.videoTitle || `Video ${job.videoId.slice(0, 8)}...`}
          </p>
          <p className="text-xs font-mono text-on-surface-variant">{job.videoId}</p>
        </div>
      </td>
      <td className="px-4 py-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <span className="text-sm text-on-surface">
            {job.templateName || `${locale === 'vi' ? 'Mẫu' : 'Template'} #${job.templateId}`}
          </span>
        </div>
      </td>
      <td className="px-4 py-4">
        <span className="text-sm font-mono text-on-surface">{formatPublishTarget(job.target)}</span>
      </td>
      <td className="px-4 py-4">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
            statusConfig.bg,
            statusConfig.color,
          )}
        >
          {statusConfig.icon}
          {translatedStatus}
        </span>
      </td>
      <td className="px-4 py-4 text-sm text-on-surface-variant tabular-nums">
        {formatPublishQueueDate(job.createdAt, locale)}
      </td>
      <td className="px-4 py-4 text-right">
        <div className="flex items-center justify-end gap-2">
          {job.status === 'pending_approval' && (
            <Button
              size="sm"
              onClick={() => onApprove(job.id)}
              disabled={isApproving}
              className="min-h-[44px] rounded-full border border-tertiary/30 bg-tertiary-container text-on-tertiary-container hover:opacity-90"
            >
              {isApproving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {t('actions.approve') || (locale === 'vi' ? 'Phê duyệt' : 'Approve')}
            </Button>
          )}
          {job.status === 'failed' && (
            <Button
              size="sm"
              onClick={() => onRetry(job.id)}
              disabled={isRetrying}
              className="min-h-[44px] rounded-full border border-outline-variant/30 bg-primary-container text-on-primary-container hover:opacity-90"
            >
              {isRetrying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {t('actions.retry') || (locale === 'vi' ? 'Thử lại' : 'Retry')}
            </Button>
          )}
          {(job.status === 'sent' || job.status === 'live') && (
            <span className="inline-flex items-center rounded-full bg-secondary-container px-3 py-1.5 text-xs font-medium text-on-secondary-container">
              {job.status === 'live'
                ? (locale === 'vi' ? 'Đã đăng' : 'Live')
                : (t('actions.delivered') || (locale === 'vi' ? 'Đã gửi' : 'Delivered'))}
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}
