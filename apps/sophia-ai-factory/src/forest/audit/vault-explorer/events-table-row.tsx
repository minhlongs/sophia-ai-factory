/**
 * Single row component for Audit Vault Explorer EventsTable.
 * @module forest/audit/vault-explorer/events-table-row
 */

// i18n-namespace: auditVault

import React from 'react';
import { Eye, Copy, Check } from 'lucide-react';
import type { EnterpriseAuditEvent } from './types';

export function AuditEventTableRow({
  evt,
  t,
  copiedHash,
  onCopyHash,
  onSelectEvent,
  formatTimestamp,
}: {
  evt: EnterpriseAuditEvent;
  t: (key: string, values?: Record<string, string | number>) => string;
  copiedHash: string | null;
  onCopyHash: (hash: string) => void;
  onSelectEvent: (event: EnterpriseAuditEvent) => void;
  formatTimestamp: (ts: string | number) => string;
}) {
  return (
    <tr
      className="cursor-pointer transition-colors hover:bg-surface-container-low"
      onClick={() => onSelectEvent(evt)}
    >
      <td className="px-4 py-3">
        {evt.prevHash === null ? (
          <span
            title="Genesis Event"
            className="inline-flex items-center rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 ring-1 ring-inset ring-amber-500/25"
          >
            GENESIS
          </span>
        ) : (
          <span
            title="Chained Record"
            className="inline-flex items-center rounded bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary ring-1 ring-inset ring-primary/25"
          >
            CHAINED
          </span>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-on-surface-variant">
        {formatTimestamp(evt.timestamp)}
      </td>
      <td className="px-4 py-3">
        <span className="font-semibold text-on-surface">{evt.action}</span>
      </td>

      <td className="px-4 py-3">
        <div className="flex flex-col">
          <span className="text-on-surface">{evt.actorEmail || evt.actorId}</span>
          {evt.actorEmail && (
            <span className="font-mono text-[10px] text-on-surface-variant">{evt.actorId}</span>
          )}
        </div>
      </td>

      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-on-surface">{evt.resourceType}</span>
          {evt.resourceId && (
            <span className="font-mono text-[11px] text-on-surface-variant">
              ({evt.resourceId.slice(0, 8)})
            </span>
          )}
        </div>
      </td>

      <td className="px-4 py-3 font-mono text-xs text-on-surface-variant">
        <div className="flex items-center gap-2">
          <span>
            {evt.contentHash.slice(0, 8)}...{evt.contentHash.slice(-6)}
          </span>
          <button
            type="button"
            aria-label={copiedHash === evt.contentHash ? t('table.copied') : t('table.copyHash')}
            onClick={(e) => {
              e.stopPropagation();
              onCopyHash(evt.contentHash);
            }}
            className="rounded p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {copiedHash === evt.contentHash ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </td>

      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectEvent(evt);
          }}
          className="inline-flex min-h-[36px] items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('table.viewDetails')}</span>
        </button>
      </td>
    </tr>
  );
}
