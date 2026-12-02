import React from 'react';
import * as nextIntl from 'next-intl';
import { Sparkles } from 'lucide-react';
import type { ContrastColorSpec } from '@/seed/types/white-label-branding';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

export interface SidePreviewHeroSectionProps {
  agencyName: string;
  primaryColor: string;
  accentColor: string;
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

export function SidePreviewHeroSection({
  agencyName,
  primaryColor,
  accentColor,
  footerText,
  primaryContrast,
  labels,
}: SidePreviewHeroSectionProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');
  const edgePortalBadge = isVi ? 'Cổng Nhãn Trắng Biên Mạng' : 'White-Label Edge Portal';
  const defaultFooter = isVi
    ? `© 2026 ${agencyName || 'Sophia AI'}. Đã đăng ký bản quyền.`
    : `© 2026 ${agencyName || 'Sophia AI'}. All rights reserved.`;

  return (
    <div className="p-6 space-y-5">
      <div className="space-y-2">
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-primary-container text-on-primary-container border"
          style={{ borderColor: primaryColor }}
        >
          <Sparkles className="w-3 h-3" aria-hidden="true" />
          {edgePortalBadge}
        </div>
        <h3 className="text-lg font-bold text-on-surface leading-tight">
          {labels.heroHeading}
        </h3>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {labels.heroSubheading}
        </p>
      </div>

      {/* Simulated Buttons */}
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm"
          style={{
            backgroundColor: primaryColor,
            color: primaryContrast.hex,
          }}
        >
          {labels.primaryCta}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-medium text-on-surface-variant border border-outline-variant/25"
        >
          {labels.secondaryCta}
        </span>
      </div>

      {/* Sample Feature Card */}
      <div
        className="rounded-xl p-3.5 border bg-surface-container-low space-y-1.5"
        style={{ borderColor: `${accentColor}33` }}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-on-surface">
            {labels.sampleCardTitle}
          </span>
        </div>
        <p className="text-[11px] text-on-surface-variant">{labels.sampleCardDesc}</p>
      </div>

      {/* Simulated Footer */}
      <div className="pt-4 border-t border-outline-variant/20 text-[10px] text-on-surface-variant text-center">
        {footerText || defaultFooter}
      </div>
    </div>
  );
}
