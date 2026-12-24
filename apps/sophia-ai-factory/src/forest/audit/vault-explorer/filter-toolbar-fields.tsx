import React from 'react';
import { Search } from 'lucide-react';

// i18n-namespace: auditVault

export const AUDIT_ACTION_OPTIONS = [
  'video.published',
  'video.approved',
  'video.rejected',
  'mcu.allocated',
  'apikey.created',
  'apikey.revoked',
  'payout.approved',
  'rbac.role_changed',
  'sso.configured',
  'sso.deleted',
  'custom_domain.registered',
  'custom_domain.verified',
  'branding.updated',
] as const;

export interface FilterToolbarFieldsProps {
  t: (key: string) => string;
  selectedAction: string;
  setSelectedAction: (action: string) => void;
  actorQuery: string;
  setActorQuery: (query: string) => void;
  fromDate: string;
  setFromDate: (date: string) => void;
  toDate: string;
  setToDate: (date: string) => void;
}

export function FilterToolbarFields({
  t,
  selectedAction,
  setSelectedAction,
  actorQuery,
  setActorQuery,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
}: FilterToolbarFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Action Filter */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
          {t('filters.action')}
        </label>
        <select
          value={selectedAction}
          onChange={(e) => setSelectedAction(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-outline-variant/25 bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <option value="all">{t('filters.allActions')}</option>
          {AUDIT_ACTION_OPTIONS.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>
      </div>

      {/* Actor Query */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
          {t('table.actor')}
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder={t('filters.searchActor')}
            value={actorQuery}
            onChange={(e) => setActorQuery(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-outline-variant/25 bg-surface-container-low py-2 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
          />
        </div>
      </div>

      {/* From Date */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
          {t('filters.from')}
        </label>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-outline-variant/25 bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
        />
      </div>

      {/* To Date */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
          {t('filters.to')}
        </label>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-outline-variant/25 bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
        />
      </div>
    </div>
  );
}
