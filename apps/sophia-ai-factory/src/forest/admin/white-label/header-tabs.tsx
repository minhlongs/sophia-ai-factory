/**
 * White-Label Manager Header and Tab Navigation Bar.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/header-tabs
 */

import React from 'react';
import { Globe, Palette, Eye } from 'lucide-react';
import type { WhiteLabelTab, HeaderTabLabels } from './types';

export type { HeaderTabLabels };

interface HeaderTabsProps {
  activeTab: WhiteLabelTab;
  setActiveTab: (tab: WhiteLabelTab) => void;
  labels: HeaderTabLabels;
}

export function HeaderTabs({
  activeTab,
  setActiveTab,
  labels,
}: HeaderTabsProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/25 pb-6">
      <div>
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
            <Globe className="w-6 h-6" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-on-surface">{labels.title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">{labels.subtitle}</p>
      </div>

      <div className="flex items-center bg-surface-container-low border border-outline-variant/25 p-1 rounded-xl self-start md:self-auto">
        <button
          type="button"
          onClick={() => setActiveTab('domains')}
          className={`flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'domains'
              ? 'bg-surface-container text-on-surface shadow-sm border border-outline-variant/20'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Globe className="w-4 h-4" aria-hidden="true" />
          {labels.domains}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'branding'
              ? 'bg-surface-container text-on-surface shadow-sm border border-outline-variant/20'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Palette className="w-4 h-4" aria-hidden="true" />
          {labels.branding}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('preview')}
          className={`flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'preview'
              ? 'bg-surface-container text-on-surface shadow-sm border border-outline-variant/20'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Eye className="w-4 h-4" aria-hidden="true" />
          {labels.preview}
        </button>
      </div>
    </div>
  );
}
