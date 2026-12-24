/**
 * Audit Vault Explorer Detail Modal
 * Layer: forest/audit (UI components & presentation)
 *
 * @module forest/audit/vault-explorer/detail-modal
 */

// i18n-namespace: auditVault

import React from 'react';
import { FileCode, X } from 'lucide-react';
import type { EnterpriseAuditEvent } from './types';
import { DetailModalHashCard } from './detail-modal-hash-card';
import { DetailModalMetadata } from './detail-modal-metadata';

export interface DetailModalProps {
  t: (key: string) => string;
  selectedEvent: EnterpriseAuditEvent | null;
  copiedHash: string | null;
  onClose: () => void;
  onCopyText: (text: string) => void;
  formatTimestamp: (ts: string | number) => string;
}

export function DetailModal({
  t,
  selectedEvent,
  copiedHash,
  onClose,
  onCopyText,
  formatTimestamp,
}: DetailModalProps) {
  if (!selectedEvent) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-detail-modal-title"
        className="relative max-h-[90vh] w-full max-w-2xl space-y-6 overflow-y-auto rounded-2xl border border-outline-variant/25 bg-surface-container p-6 shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/25 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/25">
              <FileCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="audit-detail-modal-title"
                className="text-lg font-semibold text-on-surface"
              >
                {selectedEvent.action}
              </h3>
              <span className="font-mono text-xs text-on-surface-variant">
                {t('modal.eventId')}: {selectedEvent.id}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('modal.close')}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cryptographic Hash Chain Link Card */}
        <DetailModalHashCard
          t={t}
          selectedEvent={selectedEvent}
          copiedHash={copiedHash}
          onCopyText={onCopyText}
        />

        {/* Event Metadata & Payload Inspector */}
        <DetailModalMetadata
          t={t}
          selectedEvent={selectedEvent}
          copiedHash={copiedHash}
          onCopyText={onCopyText}
          formatTimestamp={formatTimestamp}
        />

        {/* Modal Footer */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('modal.close')}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-outline-variant/25 bg-surface-container-high px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('modal.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
