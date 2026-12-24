'use client';

import React, { useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Loader2, Search } from 'lucide-react';
import { Button, Input } from '@/components/stitch/ui';
import {
  ProvenanceRecordsTable,
  type ProvenanceRecord,
} from './provenance-records-table';

export type { ProvenanceRecord };

export function ProvenanceChainClient({ workspaceId: _workspaceId }: { workspaceId: string }) {
  void _workspaceId;
  const t = useTranslations('dashboard.provenance');
  const locale = useLocale();
  const isVi = locale === 'vi';
  const assetInputId = useId();
  const [assetId, setAssetId] = useState('');
  const [records, setRecords] = useState<ProvenanceRecord[]>([]);
  const [derivatives, setDerivatives] = useState<ProvenanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [traced, setTraced] = useState(false);
  const [traceError, setTraceError] = useState<string | null>(null);

  async function trace(e: React.FormEvent) {
    e.preventDefault();
    if (!assetId.trim()) return;
    setLoading(true);
    setTraced(true);
    setTraceError(null);
    try {
      const url = new URL('/api/provenance', window.location.origin);
      url.searchParams.set('assetId', assetId.trim());
      url.searchParams.set('includeDerivatives', 'true');
      const res = await fetch(url);
      const data = (await res.json().catch(() => ({}))) as {
        chain?: ProvenanceRecord[];
        derivatives?: ProvenanceRecord[];
        error?: string;
      };
      if (res.ok) {
        setRecords(data.chain ?? []);
        setDerivatives(data.derivatives ?? []);
      } else {
        const httpFallback = isVi
          ? `Không thể tra cứu chuỗi nguồn gốc (mã lỗi HTTP ${res.status}).`
          : `Unable to trace provenance chain (HTTP ${res.status}).`;
        setTraceError(data.error?.trim() ? data.error : httpFallback);
      }
    } catch (err) {
      const networkFallback = isVi
        ? 'Lỗi kết nối mạng. Vui lòng kiểm tra đường truyền và thử lại.'
        : 'Network error. Please check your connection and try again.';
      const rawMessage = err instanceof Error ? err.message.trim() : '';
      const isGenericFetchError =
        !rawMessage ||
        rawMessage === 'Failed to fetch' ||
        rawMessage === 'Network error' ||
        rawMessage.toLowerCase().includes('networkerror');
      setTraceError(isGenericFetchError ? networkFallback : rawMessage);
    } finally {
      setLoading(false);
    }
  }

  const allRecords = [...records, ...derivatives];

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/25">
        <h2 className="font-headline text-lg font-semibold text-on-surface">
          {t('create.title')}
        </h2>
        <p className="mt-1 text-sm text-on-surface-variant">{t('create.subtitle')}</p>
        <form className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end" onSubmit={trace}>
          <div className="flex-1">
            <label
              htmlFor={assetInputId}
              className="mb-1.5 block text-xs font-medium text-on-surface-variant"
            >
              {t('create.assetId')}
            </label>
            <Input
              id={assetInputId}
              className="h-auto min-h-[44px] bg-surface-container-low border-outline-variant/25 text-on-surface placeholder:text-on-surface-variant/70"
              placeholder={t('create.assetIdPlaceholder')}
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className="h-auto min-h-[44px] rounded-full px-5"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? t('list.loading') : t('create.submit')}
          </Button>
        </form>
        {traceError ? (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error border border-error/25"
          >
            {traceError}
          </p>
        ) : null}
      </div>

      <ProvenanceRecordsTable
        records={allRecords}
        traced={traced}
        loading={loading}
      />
    </div>
  );
}
