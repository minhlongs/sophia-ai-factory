/**
 * Admin Console Submodule: Tenant Directory Table Row.
 * Layer: forest/components (UI presentation; imports from @/seed and @/tree)
 *
 * @module forest/components/handover/admin-console/tenant-directory-row
 */

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Clock, Eye, ExternalLink, XCircle } from 'lucide-react';
import { Link } from '@/navigation';
import type {
  CustomerHandoverRecord,
  HandoverStatus,
} from '@/seed/handover/handover-types';

interface TenantDirectoryRowProps {
  record: CustomerHandoverRecord;
  onSelectRecord: (record: CustomerHandoverRecord) => void;
}

function formatLifecycleStatus(status: HandoverStatus, isVi: boolean): string {
  switch (status) {
    case 'active':
      return isVi ? 'Đang hoạt động' : 'Active';
    case 'at_risk':
      return isVi ? 'Cần hỗ trợ' : 'At Risk';
    case 'churned':
      return isVi ? 'Đã ngưng' : 'Churned';
    case 'pending':
    default:
      return isVi ? 'Chờ kích hoạt' : 'Pending';
  }
}

function AcceptanceStatusBadge({
  status,
  isVi,
}: {
  status: CustomerHandoverRecord['acceptance_status'];
  isVi: boolean;
}) {
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-tertiary-container text-on-tertiary-container border border-outline-variant/20">
        <Check className="w-3 h-3" aria-hidden="true" />
        {isVi ? 'Đã nghiệm thu' : 'Accepted'}
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-error-container text-on-error-container border border-outline-variant/20">
        <XCircle className="w-3 h-3" aria-hidden="true" />
        {isVi ? 'Đã từ chối' : 'Rejected'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-secondary-container text-on-secondary-container border border-outline-variant/20">
      <Clock className="w-3 h-3" aria-hidden="true" />
      {isVi ? 'Chờ ký nhận' : 'Pending'}
    </span>
  );
}

export function TenantDirectoryRow({ record, onSelectRecord }: TenantDirectoryRowProps) {
  const t = useTranslations('admin.handover');
  const locale = useLocale();
  const isVi = locale !== 'en';
  const isRecordAccepted = record.acceptance_status === 'accepted';

  return (
    <tr className="hover:bg-surface-container/60 transition-colors">
      <td className="py-3 px-3">
        <div className="font-bold text-on-surface">{record.agency_name}</div>
        <span className="text-[11px] text-on-surface-variant font-mono">
          {isVi ? 'Mã:' : 'ID:'} {record.id.slice(0, 12)}
        </span>
      </td>

      <td className="py-3 px-3">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-container text-on-primary-container border border-outline-variant/20">
          {record.tier}
        </span>
      </td>

      <td className="py-3 px-3">
        <span className="text-on-surface-variant">
          {formatLifecycleStatus(record.status, isVi)}
        </span>
      </td>

      <td className="py-3 px-3">
        <AcceptanceStatusBadge status={record.acceptance_status} isVi={isVi} />
      </td>

      <td className="py-3 px-3">
        {record.signer_name ? (
          <div>
            <span className="font-semibold text-on-surface block">{record.signer_name}</span>
            <span className="text-[11px] text-on-surface-variant block">{record.signer_role}</span>
          </div>
        ) : (
          <span className="text-on-surface-variant italic">
            {isVi ? 'Chưa ký' : 'Unsigned'}
          </span>
        )}
      </td>

      <td className="py-3 px-3 font-mono text-on-surface-variant">
        {record.certificate_hash ? (
          <span title={record.certificate_hash} className="truncate block max-w-[120px]">
            {record.certificate_hash.slice(0, 10)}...
          </span>
        ) : (
          <span className="text-on-surface-variant/60">—</span>
        )}
      </td>

      <td className="py-3 px-3 text-right">
        <div className="inline-flex flex-wrap items-center justify-end gap-2">
          {isRecordAccepted && (
            <button
              type="button"
              onClick={() => onSelectRecord(record)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-container-high text-on-surface hover:bg-surface-container-highest border border-outline-variant/30 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {t('table.inspectAction')}
            </button>
          )}

          <Link
            href="/dashboard/handover"
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-secondary-container text-on-secondary-container hover:opacity-90 border border-outline-variant/25 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            {t('table.viewPortalAction')}
          </Link>
        </div>
      </td>
    </tr>
  );
}
