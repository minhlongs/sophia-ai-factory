/**
 * White-Label Manager Domain Item Card.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/domain-item-card
 */

import React from 'react';
import {
  ExternalLink,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { CustomDomainRecord } from '@/seed/types/custom-domains';
import { DnsRecordsTable } from './dns-records-table';

interface DomainItemCardProps {
  dom: CustomDomainRecord;
  verifyingDomainId: string | null;
  deletingDomainId: string | null;
  copiedKey: string | null;
  onVerifyDomain: (id: string) => Promise<void>;
  onDeleteDomain: (id: string, hostname: string) => Promise<void>;
  onCopy: (key: string, text: string) => void;
  labels: {
    status: Record<'active' | 'pendingValidation' | 'pendingDeployment' | 'error' | 'verified' | 'pending', string>;
    actions: Record<'verifying' | 'verify' | 'deleting' | 'delete', string>;
    dnsInstructions: Record<'title' | 'cnameHost' | 'cnameTarget', string>;
  };
}

function getSslBadgePresentation(
  sslStatus: CustomDomainRecord['ssl_status'],
  statusLabels: DomainItemCardProps['labels']['status']
): { badgeClass: string; label: string } {
  if (sslStatus === 'active') {
    return { badgeClass: 'bg-success/10 text-success border-success/25', label: statusLabels.active };
  }
  const badgeClass =
    sslStatus === 'error'
      ? 'bg-error/10 text-error border-error/25'
      : 'bg-tertiary/10 text-tertiary border-tertiary/25';
  if (sslStatus === 'pending_validation') {
    return { badgeClass, label: statusLabels.pendingValidation };
  }
  if (sslStatus === 'pending_deployment') {
    return { badgeClass, label: statusLabels.pendingDeployment };
  }
  return { badgeClass, label: statusLabels.error };
}

export function DomainItemCard({
  dom,
  verifyingDomainId,
  deletingDomainId,
  copiedKey,
  onVerifyDomain,
  onDeleteDomain,
  onCopy,
  labels,
}: DomainItemCardProps) {
  const isSslActive = dom.ssl_status === 'active';
  const isVerified = dom.verification_status === 'verified' || dom.verification_status === 'active';
  const { badgeClass: sslBadgeClass, label: sslLabel } = getSslBadgePresentation(dom.ssl_status, labels.status);

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold text-on-surface tracking-wide">{dom.hostname}</span>
            <a
              href={`https://${dom.hostname}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
              aria-label={dom.hostname}
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${sslBadgeClass}`}>
              {isSslActive ? <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> : <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
              {sslLabel}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${isVerified ? 'bg-success/10 text-success border-success/25' : 'bg-surface-container-low text-on-surface-variant border-outline-variant/25'}`}>
              {isVerified ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              {isVerified ? labels.status.verified : labels.status.pending}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onVerifyDomain(dom.id)}
            disabled={verifyingDomainId === dom.id}
            className="inline-flex min-h-[44px] items-center gap-1.5 bg-surface-container-low hover:bg-surface-container-high disabled:opacity-50 text-xs font-medium text-on-surface px-3.5 py-2 rounded-xl border border-outline-variant/25 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifyingDomainId === dom.id ? 'animate-spin' : ''}`} aria-hidden="true" />
            {verifyingDomainId === dom.id ? labels.actions.verifying : labels.actions.verify}
          </button>
          <button
            type="button"
            onClick={() => onDeleteDomain(dom.id, dom.hostname)}
            disabled={deletingDomainId === dom.id}
            className="inline-flex min-h-[44px] items-center gap-1.5 bg-error-container hover:bg-error-container/90 disabled:opacity-50 text-xs font-medium text-on-error-container px-3.5 py-2 rounded-xl border border-error/25 transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            {deletingDomainId === dom.id ? labels.actions.deleting : labels.actions.delete}
          </button>
        </div>
      </div>

      <DnsRecordsTable
        dom={dom}
        copiedKey={copiedKey}
        onCopy={onCopy}
        title={labels.dnsInstructions.title}
        cnameHost={labels.dnsInstructions.cnameHost}
        cnameTarget={labels.dnsInstructions.cnameTarget}
      />
    </div>
  );
}
