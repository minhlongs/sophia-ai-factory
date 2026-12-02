/**
 * Audit Vault Explorer Main Client Component
 * Layer: forest/audit (UI components & presentation)
 *
 * @module forest/audit/vault-explorer/audit-vault-explorer
 */

'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, X } from 'lucide-react';
import { HeaderBanner } from './header-banner';
import { FilterToolbar } from './filter-toolbar';
import { EventsTable } from './events-table';
import { DetailModal } from './detail-modal';
import type { AuditVaultExplorerProps } from './types';
import { formatAuditEventTimestamp } from './vault-explorer-helpers';
import { useAuditVaultState } from './use-audit-vault-state';

export function AuditVaultExplorer(props: AuditVaultExplorerProps) {
  const t = useTranslations('auditVault');
  const {
    events,
    total,
    verification,
    isVerifying,
    isFiltering,
    selectedAction,
    setSelectedAction,
    actorQuery,
    setActorQuery,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    page,
    pageSize,
    selectedEvent,
    setSelectedEvent,
    copiedHash,
    copyToClipboard,
    actionError,
    clearActionError,
    handleVerifyChain,
    applyFilters,
    handleResetFilters,
  } = useAuditVaultState(props);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <HeaderBanner t={t} verification={verification} isVerifying={isVerifying} onVerifyChain={handleVerifyChain} />
      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-error/35 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={clearActionError}
            aria-label={t('modal.close')}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-error transition-colors hover:bg-error/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <FilterToolbar
        t={t} selectedAction={selectedAction} setSelectedAction={setSelectedAction}
        actorQuery={actorQuery} setActorQuery={setActorQuery} fromDate={fromDate}
        setFromDate={setFromDate} toDate={toDate} setToDate={setToDate}
        isFiltering={isFiltering} onApplyFilters={() => applyFilters(0)} onResetFilters={handleResetFilters}
      />
      <EventsTable
        t={t} events={events} total={total} page={page} pageSize={pageSize}
        copiedHash={copiedHash} onCopyHash={copyToClipboard} onSelectEvent={setSelectedEvent}
        onPageChange={(p) => applyFilters(p)} formatTimestamp={formatAuditEventTimestamp}
      />
      <DetailModal
        t={t} selectedEvent={selectedEvent} copiedHash={copiedHash}
        onClose={() => setSelectedEvent(null)} onCopyText={copyToClipboard} formatTimestamp={formatAuditEventTimestamp}
      />
    </div>
  );
}
