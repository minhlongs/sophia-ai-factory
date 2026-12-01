/**
 * White-Label Manager Full Live Preview Tab Component.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/full-preview-tab
 */

import React from 'react';
import * as nextIntl from 'next-intl';
import type { ContrastColorSpec } from '@/seed/types/white-label-branding';
import { FullPreviewPortalBody } from './full-preview-sections';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

interface FullPreviewTabProps {
  agencyName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  pageTitle: string;
  footerText: string;
  primaryContrast: ContrastColorSpec;
  labels: {
    title: string;
    subtitle: string;
    navHome: string;
    navCampaigns: string;
    navAnalytics: string;
    badge: string;
    heroHeading: string;
    heroSubheading: string;
    primaryCta: string;
    secondaryCta: string;
    sampleCardTitle: string;
    sampleCardDesc: string;
  };
}

export function FullPreviewTab({
  agencyName,
  logoUrl,
  primaryColor,
  accentColor,
  pageTitle,
  footerText,
  primaryContrast,
  labels,
}: FullPreviewTabProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');
  const primaryLabel = isVi ? 'Màu chính:' : 'Primary:';
  const accentLabel = isVi ? 'Màu nhấn:' : 'Accent:';
  const portalSubtitle = isVi ? 'Cổng AI Doanh Nghiệp' : 'Enterprise AI Portal';
  const fallbackLogoAlt = isVi ? 'Logo Sophia AI Factory' : 'Sophia AI Factory Logo';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-low border border-outline-variant/25 p-4 rounded-xl text-xs text-on-surface-variant">
        <div>
          <h3 className="text-base font-semibold text-on-surface">{labels.title}</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">{labels.subtitle}</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-mono">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} aria-hidden="true" />
            {primaryLabel} {primaryColor}
          </span>
          <span className="flex items-center gap-1.5 font-mono">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />
            {accentLabel} {accentColor}
          </span>
        </div>
      </div>

      {/* Full Screen Portal Simulation Card */}
      <div className="rounded-3xl border border-outline-variant/25 bg-surface-container-lowest overflow-hidden shadow-sm">
        {/* Navigation Header */}
        <header className="px-8 py-4 border-b border-outline-variant/20 flex items-center justify-between backdrop-blur-md bg-surface-container-lowest/90 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={agencyName || fallbackLogoAlt} className="w-8 h-8 object-contain" />
            ) : (
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm"
                style={{ backgroundColor: primaryColor, color: primaryContrast.hex }}
              >
                {agencyName ? agencyName.charAt(0).toUpperCase() : 'S'}
              </div>
            )}
            <div>
              <span className="text-sm font-bold text-on-surface tracking-tight">
                {agencyName || 'Sophia AI Factory'}
              </span>
              <div className="text-[10px] text-on-surface-variant">{portalSubtitle}</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-on-surface-variant">
            <span className="text-on-surface hover:text-on-surface cursor-pointer transition-colors">
              {labels.navHome}
            </span>
            <span className="hover:text-on-surface cursor-pointer transition-colors">
              {labels.navCampaigns}
            </span>
            <span className="hover:text-on-surface cursor-pointer transition-colors">
              {labels.navAnalytics}
            </span>
          </nav>

          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-surface-container-high text-on-surface border"
              style={{ borderColor: accentColor }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
              {labels.badge}
            </span>
            <span
              aria-hidden="true"
              className="inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold shadow-sm"
              style={{ backgroundColor: primaryColor, color: primaryContrast.hex }}
            >
              {labels.primaryCta}
            </span>
          </div>
        </header>

        <FullPreviewPortalBody
          agencyName={agencyName}
          primaryColor={primaryColor}
          accentColor={accentColor}
          pageTitle={pageTitle}
          footerText={footerText}
          primaryContrast={primaryContrast}
          labels={labels}
        />
      </div>
    </div>
  );
}
