/**
 * Audit Vault Explorer Filter Toolbar
 * Layer: forest/audit (UI components & presentation)
 *
 * @module forest/audit/vault-explorer/filter-toolbar
 */

// i18n-namespace: auditVault

import React from 'react';
import { Filter } from 'lucide-react';
import {
  FilterToolbarFields,
  AUDIT_ACTION_OPTIONS,
  type FilterToolbarFieldsProps,
} from './filter-toolbar-fields';

export { AUDIT_ACTION_OPTIONS, FilterToolbarFields, type FilterToolbarFieldsProps };

export interface FilterToolbarProps extends FilterToolbarFieldsProps {
  isFiltering: boolean;
  onApplyFilters: () => void;
  onResetFilters: () => void;
}

export function FilterToolbar({
  t,
  selectedAction,
  setSelectedAction,
  actorQuery,
  setActorQuery,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  isFiltering,
  onApplyFilters,
  onResetFilters,
}: FilterToolbarProps) {
  return (
    <div className="rounded-xl border border-outline-variant/25 bg-surface-container p-4 backdrop-blur-sm">
      <FilterToolbarFields
        t={t}
        selectedAction={selectedAction}
        setSelectedAction={setSelectedAction}
        actorQuery={actorQuery}
        setActorQuery={setActorQuery}
        fromDate={fromDate}
        setFromDate={setFromDate}
        toDate={toDate}
        setToDate={setToDate}
      />

      {/* Action Buttons */}
      <div className="mt-4 flex items-center justify-end gap-3 border-t border-outline-variant/25 pt-3">
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {t('filters.reset')}
        </button>
        <button
          type="button"
          onClick={onApplyFilters}
          disabled={isFiltering}
          aria-busy={isFiltering}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
        >
          <Filter className={`h-3.5 w-3.5 ${isFiltering ? 'animate-pulse' : ''}`} aria-hidden="true" />
          {isFiltering ? `${t('filters.apply')}…` : t('filters.apply')}
        </button>
      </div>
    </div>
  );
}
