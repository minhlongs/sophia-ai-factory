/**
 * White-Label Manager Add Custom Domain Form Card.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/domain-add-card
 */

import React from 'react';
import { Globe, Plus, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

interface DomainAddCardProps {
  newHostname: string;
  setNewHostname: (value: string) => void;
  isAddingDomain: boolean;
  domainError: string | null;
  domainSuccess: string | null;
  onAddDomain: (e: React.FormEvent) => Promise<void>;
  labels: {
    addButton: string;
    description: string;
    inputPlaceholder: string;
    adding: string;
  };
}

export function DomainAddCard({
  newHostname,
  setNewHostname,
  isAddingDomain,
  domainError,
  domainSuccess,
  onAddDomain,
  labels,
}: DomainAddCardProps) {
  return (
    <div className="bg-surface-container border border-outline-variant/25 rounded-2xl p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-on-surface flex items-center gap-2">
        <Plus className="w-5 h-5 text-primary dark:text-secondary" aria-hidden="true" />
        {labels.addButton}
      </h3>
      <p className="text-sm text-on-surface-variant mt-1">{labels.description}</p>

      <form onSubmit={onAddDomain} className="mt-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Globe className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={newHostname}
            onChange={(e) => setNewHostname(e.target.value)}
            placeholder={labels.inputPlaceholder}
            disabled={isAddingDomain}
            className="w-full min-h-[44px] bg-surface-container-low border border-outline-variant/25 rounded-xl pl-10 pr-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
          />
        </div>
        <button
          type="submit"
          disabled={isAddingDomain || !newHostname.trim()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-primary-container hover:bg-primary-container/90 disabled:bg-surface-container-high disabled:text-on-surface-variant text-on-primary-container text-sm font-semibold px-5 py-2.5 rounded-xl shadow-sm transition-all"
        >
          {isAddingDomain ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              {labels.adding}
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {labels.addButton}
            </>
          )}
        </button>
      </form>

      {domainError && (
        <div
          role="alert"
          className="mt-4 p-3 rounded-xl bg-error/10 border border-error/25 text-error text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{domainError}</span>
        </div>
      )}

      {domainSuccess && (
        <div className="mt-4 p-3 rounded-xl bg-success/10 border border-success/25 text-success text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{domainSuccess}</span>
        </div>
      )}
    </div>
  );
}
