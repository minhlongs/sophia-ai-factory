/**
 * Audit Vault Explorer Detail Modal Metadata & Payload Sections
 * Layer: forest/audit (UI components & presentation)
 *
 * @module forest/audit/vault-explorer/detail-modal-metadata
 */

// i18n-namespace: auditVault

import React from 'react';
import { Check, Copy } from 'lucide-react';
import type { EnterpriseAuditEvent } from './types';

export interface DetailModalMetadataProps {
  t: (key: string) => string;
  selectedEvent: EnterpriseAuditEvent;
  copiedHash?: string | null;
  onCopyText: (text: string) => void;
  formatTimestamp: (ts: string | number) => string;
}

export function DetailModalMetadata({
  t,
  selectedEvent,
  copiedHash = null,
  onCopyText,
  formatTimestamp,
}: DetailModalMetadataProps) {
  const payloadJson = JSON.stringify(selectedEvent.payload, null, 2);
  const isPayloadCopied = copiedHash === payloadJson;

  return (
    <>
      {/* Event Metadata Grid */}
      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.actor')}</span>
          <p className="mt-0.5 font-medium text-on-surface">
            {selectedEvent.actorEmail || selectedEvent.actorId}
          </p>
        </div>
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.timestamp')}</span>
          <p className="mt-0.5 font-medium text-on-surface">
            {formatTimestamp(selectedEvent.timestamp)}
          </p>
        </div>
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.resourceType')}</span>
          <p className="mt-0.5 font-medium text-on-surface">
            {selectedEvent.resourceType}
          </p>
        </div>
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.resourceId')}</span>
          <p className="mt-0.5 font-mono font-medium text-on-surface">
            {selectedEvent.resourceId || 'N/A'}
          </p>
        </div>
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.ipAddress')}</span>
          <p className="mt-0.5 font-mono font-medium text-on-surface">
            {selectedEvent.ipAddress || 'Internal Edge'}
          </p>
        </div>
        <div className="rounded-lg border border-outline-variant/25 bg-surface-container-low p-3">
          <span className="text-on-surface-variant">{t('modal.userAgent')}</span>
          <p className="mt-0.5 truncate font-medium text-on-surface">
            {selectedEvent.userAgent || 'Sophia Platform Services'}
          </p>
        </div>
      </div>

      {/* Payload JSON Inspector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-on-surface">
            {t('modal.payload')}
          </span>
          <button
            type="button"
            onClick={() => onCopyText(payloadJson)}
            aria-label={isPayloadCopied ? t('table.copied') : t('modal.payload')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-outline-variant/25 bg-surface-container-low px-3 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {isPayloadCopied ? (
              <Check
                className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isPayloadCopied ? t('table.copied') : t('modal.payload')}
            </span>
          </button>
        </div>
        <pre className="max-h-56 overflow-auto rounded-lg border border-outline-variant/25 bg-surface-container-low p-3.5 font-mono text-xs text-on-surface">
          {payloadJson}
        </pre>
      </div>
    </>
  );
}
