/**
 * Cryptographic hash chain card for Audit Vault Explorer DetailModal.
 * @module forest/audit/vault-explorer/detail-modal-hash-card
 */

// i18n-namespace: auditVault

import React from 'react';
import { Hash, ArrowRight, Copy, Check } from 'lucide-react';
import type { EnterpriseAuditEvent } from './types';

export function DetailModalHashCard({
  t,
  selectedEvent,
  copiedHash,
  onCopyText,
}: {
  t: (key: string) => string;
  selectedEvent: EnterpriseAuditEvent;
  copiedHash: string | null;
  onCopyText: (text: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-primary/25 bg-surface-container-low p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <Hash className="h-4 w-4" aria-hidden="true" />
        <span>{t('modal.cryptographicLink')}</span>
      </div>

      <div className="space-y-2">
        <div>
          <span className="text-xs font-medium text-on-surface-variant">
            {t('modal.prevHash')}:
          </span>
          <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-outline-variant/25 bg-surface-container px-2.5 py-1 font-mono text-xs text-on-surface">
            <span className="truncate">
              {selectedEvent.prevHash || `(null) - ${t('modal.genesisEvent')}`}
            </span>
            {selectedEvent.prevHash && (
              <button
                type="button"
                onClick={() => onCopyText(selectedEvent.prevHash!)}
                aria-label={
                  copiedHash === selectedEvent.prevHash
                    ? t('table.copied')
                    : `${t('table.copyHash')} (${t('modal.prevHash')})`
                }
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {copiedHash === selectedEvent.prevHash ? (
                  <Check
                    className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-center text-primary">
          <ArrowRight className="h-4 w-4 rotate-90" aria-hidden="true" />
        </div>

        <div>
          <span className="text-xs font-medium text-on-surface-variant">
            {t('modal.contentHash')}:
          </span>
          <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-outline-variant/25 bg-surface-container px-2.5 py-1 font-mono text-xs text-emerald-700 dark:text-emerald-400">
            <span className="truncate">{selectedEvent.contentHash}</span>
            <button
              type="button"
              onClick={() => onCopyText(selectedEvent.contentHash)}
              aria-label={
                copiedHash === selectedEvent.contentHash
                  ? t('table.copied')
                  : `${t('table.copyHash')} (${t('modal.contentHash')})`
              }
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {copiedHash === selectedEvent.contentHash ? (
                <Check
                  className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="text-[11px] italic text-on-surface-variant">
          {t('modal.hashFormula')}
        </div>
      </div>
    </div>
  );
}
