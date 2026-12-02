'use client';

import { useState } from 'react';
import type { U06Content } from './u06-contract';

interface U06ExportButtonProps {
  content: U06Content;
  variant?: 'dark' | 'light' | 'compact';
}

export function U06ExportButton({ content, variant = 'dark' }: U06ExportButtonProps) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExport = async () => {
    if (status === 'busy') {
      return;
    }
    setStatus('busy');
    setErrorMessage(null);

    try {
      const response = await fetch('/api/v1/analytics/export?format=csv', {
        method: 'GET',
        credentials: 'same-origin',
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error || content.exportErrorLabel);
        setStatus('error');
        return;
      }

      const blob = await response.blob();
      if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = 'sophia-analytics.csv';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(objectUrl);
      }
      setStatus('success');
    } catch {
      setErrorMessage(content.exportErrorLabel);
      setStatus('error');
    }
  };

  const buttonClass =
    variant === 'light'
      ? 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors disabled:opacity-60'
      : variant === 'compact'
        ? 'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-xs font-medium text-on-surface hover:opacity-90 transition-opacity disabled:opacity-60'
        : 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-surface-container-high border border-outline-variant/30 px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors disabled:opacity-60';

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        data-testid="dashboard-export-data-btn"
        disabled={status === 'busy'}
        onClick={() => void handleExport()}
        className={buttonClass}
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {status === 'busy' ? 'progress_activity' : 'download'}
        </span>
        <span>{status === 'busy' ? content.exportBusyLabel : content.exportIdleLabel}</span>
      </button>

      {status === 'success' && (
        <p
          data-testid="dashboard-export-status"
          role="status"
          aria-live="polite"
          className="font-mono text-xs text-tertiary"
        >
          {content.exportSuccessLabel}
        </p>
      )}

      {status === 'error' && errorMessage && (
        <p
          data-testid="dashboard-export-error"
          role="alert"
          className="font-mono text-xs text-error"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
