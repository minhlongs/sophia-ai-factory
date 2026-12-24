/**
 * White-Label Manager Branding Form Footer, Text Fields & Feedback Alerts.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/branding-form-footer
 */

import React from 'react';
import { Sparkles, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { BrandingFormLabels } from './types';

export interface BrandingTextFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}

export function BrandingTextField({
  label,
  value,
  onChange,
  placeholder,
}: BrandingTextFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-on-surface">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-[44px] bg-surface-container-low border border-outline-variant/25 rounded-xl px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary"
      />
    </div>
  );
}

export interface BrandingFormFooterProps {
  brandingSuccess: string | null;
  brandingError: string | null;
  isSavingBranding: boolean;
  onResetDefaults: () => void;
  labels: BrandingFormLabels;
}

export function BrandingFormFooter({
  brandingSuccess,
  brandingError,
  isSavingBranding,
  onResetDefaults,
  labels,
}: BrandingFormFooterProps) {
  return (
    <>
      {brandingError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{brandingError}</span>
        </div>
      )}

      {brandingSuccess && (
        <div className="p-3 rounded-xl bg-success/10 border border-success/25 text-success text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{brandingSuccess}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-outline-variant/25">
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex min-h-[44px] items-center px-3 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
        >
          {labels.actions.reset}
        </button>

        <button
          type="submit"
          disabled={isSavingBranding}
          className="inline-flex min-h-[44px] items-center gap-2 bg-primary-container hover:bg-primary-container/90 disabled:opacity-50 text-on-primary-container text-sm font-semibold px-6 py-2.5 rounded-xl shadow-sm transition-all"
        >
          {isSavingBranding ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              {labels.actions.saving}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {labels.actions.save}
            </>
          )}
        </button>
      </div>
    </>
  );
}
