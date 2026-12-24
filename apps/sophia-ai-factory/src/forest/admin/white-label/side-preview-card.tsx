/**
 * White-Label Manager Side Preview Card.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/side-preview-card
 */

import React from 'react';
import * as nextIntl from 'next-intl';
import type { ContrastColorSpec } from '@/seed/types/white-label-branding';
import { SidePreviewHeroSection } from './side-preview-hero-section';
export { SidePreviewHeroSection } from './side-preview-hero-section';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

interface SidePreviewCardProps {
  agencyName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  pageTitle: string;
  footerText: string;
  primaryContrast: ContrastColorSpec;
  labels: {
    livePreviewTitle: string;
    livePreviewDescription: string;
    navHome: string;
    navCampaigns: string;
    badge: string;
    heroHeading: string;
    heroSubheading: string;
    primaryCta: string;
    secondaryCta: string;
    sampleCardTitle: string;
    sampleCardDesc: string;
  };
}

export function SidePreviewCard({
  agencyName,
  logoUrl,
  primaryColor,
  accentColor,
  pageTitle,
  footerText,
  primaryContrast,
  labels,
}: SidePreviewCardProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');
  const defaultWindowTitle = agencyName
    ? isVi
      ? `Cổng ${agencyName}`
      : `${agencyName} Portal`
    : 'Sophia AI Factory';
  const fallbackLogoAlt = isVi ? 'Logo Sophia AI Studio' : 'Sophia AI Studio Logo';

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-on-surface">{labels.livePreviewTitle}</h3>
        <p className="text-xs text-on-surface-variant mt-0.5">{labels.livePreviewDescription}</p>
      </div>

      <div className="rounded-2xl border border-outline-variant/25 bg-surface-container-lowest overflow-hidden shadow-sm">
        {/* Window Bar */}
        <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant/25 flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-error/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-tertiary/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-success/70" />
          </div>
          <div className="mx-auto text-[11px] font-mono text-on-surface-variant px-3 py-0.5 rounded bg-surface-container-lowest border border-outline-variant/25 truncate max-w-[200px]">
            {pageTitle || defaultWindowTitle}
          </div>
        </div>

        {/* Portal Header */}
        <div className="px-5 py-3 border-b border-outline-variant/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={agencyName || fallbackLogoAlt}
                className="w-6 h-6 object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold"
                style={{
                  backgroundColor: primaryColor,
                  color: primaryContrast.hex,
                }}
              >
                {agencyName ? agencyName.charAt(0).toUpperCase() : 'S'}
              </div>
            )}
            <span className="text-xs font-bold text-on-surface tracking-tight">
              {agencyName || 'Sophia AI Studio'}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
            <span className="hover:text-on-surface transition-colors">{labels.navHome}</span>
            <span className="hover:text-on-surface transition-colors">{labels.navCampaigns}</span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container-high text-on-surface border"
              style={{ borderColor: accentColor }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
              {labels.badge}
            </span>
          </div>
        </div>

        {/* Hero Preview */}
        <SidePreviewHeroSection
          agencyName={agencyName}
          primaryColor={primaryColor}
          accentColor={accentColor}
          footerText={footerText}
          primaryContrast={primaryContrast}
          labels={labels}
        />
      </div>
    </div>
  );
}
