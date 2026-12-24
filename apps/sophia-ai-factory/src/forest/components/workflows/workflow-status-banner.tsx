'use client';

/**
 * Overall status banner for WorkflowTimeline.
 * Layer: forest/components/workflows
 * @module forest/components/workflows/workflow-status-banner
 */

import { classForStatus } from './workflow-step-status';

interface Props {
  status: string;
  locale: string;
}

const STATUS_LABELS_VI: Record<string, string> = {
  completed: 'Hoàn thành',
  failed: 'Thất bại',
  running: 'Đang chạy',
};

const STATUS_LABELS_EN: Record<string, string> = {
  completed: 'Completed',
  failed: 'Failed',
  running: 'Running',
};

function getStatusLabel(status: string, locale: string): string {
  if (locale === 'vi') {
    return STATUS_LABELS_VI[status] ?? 'Chờ xử lý';
  }
  return STATUS_LABELS_EN[status] ?? 'Queued';
}

export function WorkflowStatusBanner({ status, locale }: Props) {
  const isRunning = status === 'running';
  const isTerminal = ['completed', 'failed'].includes(status);

  return (
    <div className="flex items-center gap-3">
      <span
        className={`text-sm font-medium px-3 py-1 rounded-full ${classForStatus(status)}`}
      >
        {getStatusLabel(status, locale)}
      </span>
      {isRunning && (
        <span className="material-symbols-outlined text-base text-primary motion-safe:animate-spin">
          progress_activity
        </span>
      )}
      {isTerminal && (
        <span
          className={`material-symbols-outlined text-base ${
            status === 'completed' ? 'text-green-600' : 'text-red-700'
          }`}
        >
          {status === 'completed' ? 'check_circle' : 'cancel'}
        </span>
      )}
    </div>
  );
}