'use client';

import React, { Fragment, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, EyeOff, Clock, GitBranch, User, Cpu, FileText } from 'lucide-react';
import { Badge } from '@/components/stitch/ui';

export interface ProvenanceRecord {
  id: string;
  workspaceId: string;
  assetId: string;
  agentRunId?: string;
  action: string;
  actorType: 'agent' | 'human';
  actorId: string;
  model?: string;
  modelVersion?: string;
  prompt?: string;
  sourceAssetId?: string;
  derivativeOf?: string;
  metadata?: Record<string, unknown>;
  createdAt: number;
}

type ActionBadgeColor = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'neutral';

const ACTION_META: Record<string, { label: string; color: ActionBadgeColor }> = {
  created: { label: 'created', color: 'primary' },
  generated: { label: 'generated', color: 'secondary' },
  edited: { label: 'edited', color: 'warning' },
  approved: { label: 'approved', color: 'success' },
  rejected: { label: 'rejected', color: 'error' },
  published: { label: 'published', color: 'success' },
  derived: { label: 'derived', color: 'primary' },
  archived: { label: 'archived', color: 'neutral' },
};

const ACTOR_META: Record<string, { icon: React.ElementType; label: string }> = {
  agent: { icon: Cpu, label: 'agent' },
  human: { icon: User, label: 'human' },
};

interface ProvenanceRecordsTableProps {
  records: ProvenanceRecord[];
  traced: boolean;
  loading: boolean;
}

function formatTimestamp(createdAt: number, dateLocale: string): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return '—';
  return new Date(createdAt * 1000).toLocaleString(dateLocale);
}

function formatModelDisplay(model?: string, modelVersion?: string): string {
  if (!model) return '—';
  return modelVersion ? `${model} (${modelVersion})` : model;
}

function buildDetailFields(
  record: ProvenanceRecord,
  isVi: boolean,
): Array<{ label: string; value: string }> {
  const fields: Array<{ label: string; value: string }> = [
    { label: isVi ? 'Mã bản ghi / Hash' : 'Record ID / Hash', value: record.id },
    {
      label: isVi ? 'Tài sản gốc / Cha' : 'Parent / Source Asset',
      value: record.sourceAssetId ?? record.derivativeOf ?? '—',
    },
    { label: isVi ? 'Mã người thực hiện' : 'Actor ID', value: record.actorId || '—' },
    {
      label: isVi ? 'Mô hình & Phiên bản' : 'Model & Version',
      value: formatModelDisplay(record.model, record.modelVersion),
    },
    { label: isVi ? 'Không gian làm việc' : 'Workspace ID', value: record.workspaceId },
  ];

  if (record.agentRunId) {
    fields.push({
      label: isVi ? 'Mã lượt chạy AI' : 'Agent Run ID',
      value: record.agentRunId,
    });
  }

  return fields;
}

function RecordDetailDisclosure({
  record,
  isVi,
}: {
  record: ProvenanceRecord;
  isVi: boolean;
}) {
  const hasMetadata = Boolean(record.metadata && Object.keys(record.metadata).length > 0);
  const fields = buildDetailFields(record, isVi);

  return (
    <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/25 space-y-3 text-xs">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => (
          <div key={field.label}>
            <span className="block font-medium text-on-surface-variant">{field.label}</span>
            <span className="mt-0.5 block break-all font-mono text-on-surface">{field.value}</span>
          </div>
        ))}
      </div>

      {record.prompt ? (
        <div>
          <span className="block font-medium text-on-surface-variant">
            {isVi ? 'Câu lệnh tạo nội dung' : 'Prompt'}
          </span>
          <p className="mt-1 rounded-lg bg-surface-container p-2.5 text-on-surface border border-outline-variant/25 whitespace-pre-wrap break-words">
            {record.prompt}
          </p>
        </div>
      ) : null}

      <div>
        <span className="block font-medium text-on-surface-variant">
          {isVi ? 'Siêu dữ liệu (Metadata)' : 'Metadata'}
        </span>
        {hasMetadata ? (
          <pre className="mt-1 overflow-x-auto rounded-lg bg-surface-container p-2.5 font-mono text-xs text-on-surface border border-outline-variant/25">
            {JSON.stringify(record.metadata, null, 2)}
          </pre>
        ) : (
          <p className="mt-1 text-on-surface-variant">
            {isVi ? 'Không có siêu dữ liệu bổ sung.' : 'No additional metadata recorded.'}
          </p>
        )}
      </div>
    </div>
  );
}

export function ProvenanceRecordsTable({ records, traced, loading }: ProvenanceRecordsTableProps) {
  const t = useTranslations('dashboard.provenance');
  const locale = useLocale();
  const isVi = locale === 'vi';
  const dateLocale = isVi ? 'vi-VN' : 'en-US';
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleDetails = (recordId: string) => {
    setExpandedId((prev) => (prev === recordId ? null : recordId));
  };

  return (
    <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/25">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-lg font-semibold text-on-surface">{t('list.title')}</h2>
        <Badge variant="soft" color="primary" size="sm">
          {records.length} {t('list.count')}
        </Badge>
      </div>
      {!traced ? (
        <div className="py-8 text-center text-on-surface-variant">
          <GitBranch className="mx-auto mb-2 h-8 w-8" aria-hidden="true" />
          <p className="text-sm">{t('list.noAsset')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/25">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/25 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                <th className="px-3 sm:px-5 py-3.5">{t('list.asset')}</th>
                <th className="px-3 sm:px-5 py-3.5">{t('list.action')}</th>
                <th className="px-3 sm:px-5 py-3.5">{t('list.actor')}</th>
                <th className="px-3 sm:px-5 py-3.5">{t('list.model')}</th>
                <th className="px-3 sm:px-5 py-3.5">{t('list.source')}</th>
                <th className="px-3 sm:px-5 py-3.5">{t('list.updated')}</th>
                <th className="px-3 sm:px-5 py-3.5 text-right">{t('list.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-on-surface-variant">
                    <div className="inline-flex items-center gap-3">
                      <span
                        className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"
                        aria-hidden="true"
                      />
                      <span>{t('list.loading')}</span>
                    </div>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-on-surface-variant">
                    {t('list.empty')}
                  </td>
                </tr>
              ) : (
                records.map((record) => {
                  const actionMeta = ACTION_META[record.action] ?? {
                    label: record.action,
                    color: 'neutral' as const,
                  };
                  const actorMeta = ACTOR_META[record.actorType] ?? {
                    icon: User,
                    label: record.actorType,
                  };
                  const ActorIcon = actorMeta.icon;
                  const isExpanded = expandedId === record.id;
                  const detailId = `provenance-detail-${record.id}`;
                  const actionLabel = isExpanded
                    ? isVi
                      ? 'Ẩn chi tiết bản ghi'
                      : 'Hide record details'
                    : t('actions.view');

                  return (
                    <Fragment key={record.id}>
                      <tr className="transition-colors hover:bg-surface-container-low/60">
                        <td className="px-3 sm:px-5 py-3.5 text-on-surface">
                          <div className="flex items-center gap-2">
                            <FileText
                              className="h-4 w-4 shrink-0 text-on-surface-variant"
                              aria-hidden="true"
                            />
                            <span className="font-mono text-xs font-medium">{record.assetId}</span>
                          </div>
                        </td>
                        <td className="px-3 sm:px-5 py-3.5">
                          <Badge variant="soft" color={actionMeta.color} size="sm">
                            {t(`action.${record.action}` as const)}
                          </Badge>
                        </td>
                        <td className="px-3 sm:px-5 py-3.5 text-on-surface">
                          <div className="flex items-center gap-2">
                            <ActorIcon
                              className="h-4 w-4 shrink-0 text-on-surface-variant"
                              aria-hidden="true"
                            />
                            <span>{t(`actor.${record.actorType}` as const)}</span>
                          </div>
                        </td>
                        <td className="px-3 sm:px-5 py-3.5 font-mono text-xs text-on-surface-variant">
                          {record.model ?? '—'}
                        </td>
                        <td className="px-3 sm:px-5 py-3.5 font-mono text-xs text-on-surface-variant">
                          {record.sourceAssetId ?? record.derivativeOf ?? '—'}
                        </td>
                        <td className="px-3 sm:px-5 py-3.5 text-on-surface-variant">
                          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{formatTimestamp(record.createdAt, dateLocale)}</span>
                          </div>
                        </td>
                        <td className="px-3 sm:px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => toggleDetails(record.id)}
                            aria-expanded={isExpanded}
                            aria-controls={detailId}
                            aria-label={actionLabel}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-3 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                          >
                            {isExpanded ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span className="sr-only">{actionLabel}</span>
                          </button>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr id={detailId} className="bg-surface-container-low/40">
                          <td colSpan={7} className="px-3 sm:px-5 py-4">
                            <RecordDetailDisclosure record={record} isVi={isVi} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
