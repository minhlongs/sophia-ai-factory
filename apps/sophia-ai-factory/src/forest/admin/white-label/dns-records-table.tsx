/**
 * DNS Records Table for Domain Item Card.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/dns-records-table
 */

import React from 'react';
import * as nextIntl from 'next-intl';
import { Check, Copy } from 'lucide-react';
import type { CustomDomainRecord } from '@/seed/types/custom-domains';
import { PRODUCTION_TECHNICAL_HOSTNAME } from '@/seed/domain/technical-identity';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

export interface DnsRecordInfo {
  type?: string;
  name?: string;
  value?: string;
}

export function parseDns(val: unknown): DnsRecordInfo | null {
  if (!val) return null;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as DnsRecordInfo;
    } catch {
      return null;
    }
  }
  return val as DnsRecordInfo;
}

interface DnsRowProps {
  type: string;
  name: string;
  value: string;
  typeColor: string;
  copyId: string;
  copyLabel: string;
  copiedKey: string | null;
  onCopy: (key: string, val: string) => void;
}

function DnsRow({
  type,
  name,
  value,
  typeColor,
  copyId,
  copyLabel,
  copiedKey,
  onCopy,
}: DnsRowProps) {
  return (
    <tr>
      <td className={`py-2 font-bold ${typeColor}`}>{type}</td>
      <td className="py-2 text-on-surface max-w-[200px] truncate">{name}</td>
      <td className="py-2 text-on-surface max-w-[250px] truncate">{value}</td>
      <td className="py-2 text-right">
        <button
          type="button"
          onClick={() => onCopy(copyId, value)}
          aria-label={copyLabel}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-2 rounded-lg bg-surface-container-high hover:bg-surface-container text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
        >
          {copiedKey === copyId ? <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
        </button>
      </td>
    </tr>
  );
}

interface DnsRecordsTableProps {
  dom: CustomDomainRecord;
  copiedKey: string | null;
  onCopy: (key: string, val: string) => void;
  title: string;
  cnameHost: string;
  cnameTarget: string;
}

export function DnsRecordsTable({
  dom,
  copiedKey,
  onCopy,
  title,
  cnameHost,
  cnameTarget,
}: DnsRecordsTableProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');
  const typeHeading = isVi ? 'Loại' : 'Type';
  const copyHeading = isVi ? 'Sao chép' : 'Copy';
  const copyAriaLabel = (recordType: string) =>
    isVi ? `Sao chép bản ghi ${recordType}` : `Copy ${recordType}`;

  const ownership = parseDns(dom.ownership_verification);
  const sslDcv = parseDns(dom.ssl_verification);
  const target = dom.cname_target || `cname.${PRODUCTION_TECHNICAL_HOSTNAME}`;

  return (
    <div className="rounded-xl border border-outline-variant/25 bg-surface-container-low p-4 space-y-3">
      <div className="text-xs font-semibold text-on-surface">{title}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-on-surface-variant">
          <thead>
            <tr className="border-b border-outline-variant/25 text-on-surface-variant font-mono">
              <th className="pb-2">{typeHeading}</th>
              <th className="pb-2">{cnameHost}</th>
              <th className="pb-2">{cnameTarget}</th>
              <th className="pb-2 text-right">{copyHeading}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/15 font-mono text-[11px]">
            <DnsRow
              type="CNAME"
              name={dom.hostname}
              value={target}
              typeColor="text-primary dark:text-secondary"
              copyId={`cname-${dom.id}`}
              copyLabel={copyAriaLabel('CNAME')}
              copiedKey={copiedKey}
              onCopy={onCopy}
            />
            {ownership?.name && ownership?.value && (
              <DnsRow
                type={ownership.type || 'TXT'}
                name={ownership.name}
                value={ownership.value}
                typeColor="text-tertiary"
                copyId={`txt-${dom.id}`}
                copyLabel={copyAriaLabel(ownership.type || 'TXT')}
                copiedKey={copiedKey}
                onCopy={onCopy}
              />
            )}
            {sslDcv?.name && sslDcv?.value && (
              <DnsRow
                type={sslDcv.type || 'TXT'}
                name={sslDcv.name}
                value={sslDcv.value}
                typeColor="text-secondary"
                copyId={`ssl-${dom.id}`}
                copyLabel={copyAriaLabel(sslDcv.type || 'TXT')}
                copiedKey={copiedKey}
                onCopy={onCopy}
              />
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
