/**
 * Hero Banner and Feature Cards Grid for White-Label Full Preview Tab.
 * @module forest/admin/white-label/full-preview-sections
 */

import React from 'react';
import * as nextIntl from 'next-intl';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { ContrastColorSpec } from '@/seed/types/white-label-branding';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

export interface FullPreviewBodyProps {
  agencyName: string;
  primaryColor: string;
  accentColor: string;
  pageTitle: string;
  footerText: string;
  primaryContrast: ContrastColorSpec;
  labels: {
    heroHeading: string;
    heroSubheading: string;
    primaryCta: string;
    secondaryCta: string;
    sampleCardTitle: string;
    sampleCardDesc: string;
  };
}

export function FullPreviewPortalBody({
  agencyName,
  primaryColor,
  accentColor,
  pageTitle,
  footerText,
  primaryContrast,
  labels,
}: FullPreviewBodyProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');
  const heroBadgeText = agencyName
    ? isVi
      ? `Hệ Thống Nhãn Trắng ${agencyName}`
      : `${agencyName} White-Label Engine`
    : isVi
      ? 'Hạ Tầng Video AI Độc Lập'
      : 'Sovereign AI Video Infrastructure';
  const defaultFooter = isVi
    ? `© 2026 ${agencyName || 'Sophia AI'}. Đã đăng ký bản quyền.`
    : `© 2026 ${agencyName || 'Sophia AI'}. All rights reserved.`;

  return (
    <>
      {/* Hero Banner */}
      <div className="px-8 py-16 text-center space-y-6 max-w-3xl mx-auto">
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary-container text-on-primary-container border"
          style={{ borderColor: primaryColor }}
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {heroBadgeText}
        </div>

        <h3 className="text-3xl md:text-5xl font-black text-on-surface tracking-tight leading-tight">
          {pageTitle || labels.heroHeading}
        </h3>

        <p className="text-sm md:text-base text-on-surface-variant max-w-xl mx-auto leading-relaxed">
          {labels.heroSubheading}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            type="button"
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl text-sm font-bold shadow-sm flex items-center justify-center gap-2"
            style={{ backgroundColor: primaryColor, color: primaryContrast.hex }}
          >
            <span>{labels.primaryCta}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl text-sm font-semibold text-on-surface border border-outline-variant/25 hover:bg-surface-container-low transition-colors"
          >
            {labels.secondaryCta}
          </button>
        </div>
      </div>

      {/* Feature Cards Grid */}
      <div className="px-8 pb-16 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3"
            style={{
              borderTop: `2px solid ${idx === 2 ? accentColor : primaryColor}`,
            }}
          >
            <div
              className={
                idx === 2
                  ? 'w-9 h-9 rounded-xl flex items-center justify-center bg-surface-container-high text-on-surface border'
                  : 'w-9 h-9 rounded-xl flex items-center justify-center bg-primary-container text-on-primary-container border'
              }
              style={{
                borderColor: idx === 2 ? accentColor : primaryColor,
              }}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <h4 className="text-sm font-bold text-on-surface">
              {labels.sampleCardTitle} #{idx}
            </h4>
            <p className="text-xs text-on-surface-variant leading-relaxed">{labels.sampleCardDesc}</p>
          </div>
        ))}
      </div>

      {/* Footer */}
      <footer className="px-8 py-6 border-t border-outline-variant/20 text-xs text-on-surface-variant text-center">
        {footerText || defaultFooter}
      </footer>
    </>
  );
}
