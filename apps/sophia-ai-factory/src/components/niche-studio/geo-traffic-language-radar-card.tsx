/**
 * Global Geo-Traffic Native Video Language Radar Card
 *
 * Zen Design OS V2 (DS-MKT-01) panel mounted in Niche Studio:
 * - Reads live workspace `tracking_clicks.country` (`cf-ipcountry`) + EPC via Server Action
 * - Surfaces top buyer countries and a 1-click native language pivot CTA
 * - Always renders the 12-language global native distribution selector pills
 *
 * @module components/niche-studio/geo-traffic-language-radar-card
 */

'use client';

import React, { useEffect, useState } from 'react';
import {
  GLOBAL_VIDEO_LANGUAGE_LIST,
  getGlobalVideoLanguageSpec,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import {
  getWorkspaceGeoTrafficLanguagesAction,
  type GeoTrafficCountryStat,
  type WorkspaceGeoTrafficLanguagesReport,
} from '@/forest/actions/geo-traffic-language-actions';

export interface GeoTrafficLanguageRadarCardProps {
  readonly uiLocale: 'vi' | 'en';
  readonly selectedVideoLocale: GlobalVideoLocale;
  readonly onSelectVideoLocale: (locale: GlobalVideoLocale) => void;
}

const COPY = {
  vi: {
    title: 'Radar Ngôn Ngữ Bản Địa Theo Traffic Quốc Gia',
    subtitle:
      'Tự động đọc lưu lượng click thực tế theo quốc gia (cf-ipcountry) để chuyển ngôn ngữ kịch bản & giọng đọc bản địa 1-click.',
    badge: '12 Ngôn Ngữ Toàn Cầu · 1-Key Unified TTS',
    liveTrafficHeading: 'Traffic quốc gia đang dẫn đầu workspace',
    clicksUnit: 'clicks',
    epcLabel: 'EPC',
    pivotCtaPrefix: 'Chuyển ngôn ngữ Video theo đỉnh Traffic:',
    pivotedLabel: 'Đang dùng ngôn ngữ đỉnh Traffic:',
    selectorHeading: 'Chọn ngôn ngữ bản địa xuất video (12 thị trường affiliate)',
    emptyTrafficHint:
      'Chưa có click quốc gia từ link tracking — bạn vẫn có thể chọn sẵn 1 trong 12 ngôn ngữ bản địa bên dưới để nhắm thị trường ARPU cao ngay từ ngày đầu.',
    activeLanguageLabel: 'Ngôn ngữ video đang chọn:',
  },
  en: {
    title: 'Global Geo-Traffic Native Video Language Radar',
    subtitle:
      'Reads live workspace country clicks (cf-ipcountry) so you can pivot script & native voiceover language in 1 click.',
    badge: '12 Global Languages · 1-Key Unified TTS',
    liveTrafficHeading: 'Top country traffic driving your workspace',
    clicksUnit: 'clicks',
    epcLabel: 'EPC',
    pivotCtaPrefix: '1-Click Pivot Video Language to Top Traffic:',
    pivotedLabel: 'Active Top-Traffic Language:',
    selectorHeading: 'Select native video distribution language (12 affiliate markets)',
    emptyTrafficHint:
      'No country tracking clicks yet — pick any of the 12 native buyer languages below to target high-ARPU markets from day 1.',
    activeLanguageLabel: 'Active video language:',
  },
} as const;

function formatCountryBadge(country: GeoTrafficCountryStat, uiLocale: 'vi' | 'en'): string {
  const langLabel = uiLocale === 'vi' ? country.languageLabelVi : country.languageLabelEn;
  const nativeSpec = getGlobalVideoLanguageSpec(country.nativeLocale);
  const clicksLabel = COPY[uiLocale].clicksUnit;
  return `${country.flagEmoji} ${country.countryCode} · ${Math.round(country.sharePct)}% (${country.clicks} ${clicksLabel}) → ${langLabel} / ${nativeSpec.nativeName}`;
}

export function GeoTrafficLanguageRadarCard({
  uiLocale,
  selectedVideoLocale,
  onSelectVideoLocale,
}: GeoTrafficLanguageRadarCardProps) {
  const copy = COPY[uiLocale];
  const [report, setReport] = useState<WorkspaceGeoTrafficLanguagesReport | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() => getWorkspaceGeoTrafficLanguagesAction())
      .then((res) => {
        if (active && res?.success && res.data) {
          setReport(res.data);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const topCountries = report?.topCountries ?? [];
  const recommendedLocale = report?.recommendedPivotLocale ?? null;
  const recommendedSpec = recommendedLocale ? getGlobalVideoLanguageSpec(recommendedLocale) : null;
  const selectedSpec = getGlobalVideoLanguageSpec(selectedVideoLocale);
  const isAlreadyOnRecommended =
    recommendedLocale !== null && selectedVideoLocale === recommendedLocale;

  return (
    <section
      data-testid="geo-traffic-language-radar-card"
      data-selected-video-locale={selectedVideoLocale}
      className="rounded-xl bg-card border border-border p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-semibold text-foreground">{copy.title}</h2>
            <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-[11px] font-medium">
              {copy.badge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>
        <div className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-muted/40 border border-border px-3 py-1.5 text-xs text-foreground">
          <span className="text-muted-foreground">{copy.activeLanguageLabel}</span>
          <span className="font-semibold">
            {selectedSpec.flagEmoji} {selectedSpec.nativeName}
          </span>
        </div>
      </div>

      {topCountries.length > 0 ? (
        <div
          data-testid="geo-traffic-live-banner"
          className="rounded-lg bg-muted/40 border border-border p-3 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-xs font-medium text-foreground">{copy.liveTrafficHeading}</span>
            {recommendedLocale && recommendedSpec && (
              <button
                type="button"
                data-testid="geo-traffic-pivot-cta"
                onClick={() => onSelectVideoLocale(recommendedLocale)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border ${
                  isAlreadyOnRecommended
                    ? 'bg-secondary text-secondary-foreground border-border'
                    : 'bg-primary text-primary-foreground border-primary hover:bg-primary/90'
                }`}
              >
                {isAlreadyOnRecommended ? copy.pivotedLabel : copy.pivotCtaPrefix}{' '}
                {recommendedSpec.flagEmoji} {recommendedSpec.nativeName}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {topCountries.map((country) => {
              const isCountryActive = selectedVideoLocale === country.nativeLocale;
              return (
                <button
                  key={country.countryCode}
                  type="button"
                  data-testid={`geo-country-badge-${country.countryCode}`}
                  onClick={() => onSelectVideoLocale(country.nativeLocale)}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    isCountryActive
                      ? 'bg-primary/10 text-primary border-primary font-semibold'
                      : 'bg-background text-foreground border-border hover:bg-muted'
                  }`}
                >
                  <span>{formatCountryBadge(country, uiLocale)}</span>
                  {country.epcUsd > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-muted-foreground">
                      {copy.epcLabel} ${country.epcUsd.toFixed(2)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground rounded-lg bg-muted/40 border border-border px-3 py-2">
          {copy.emptyTrafficHint}
        </p>
      )}

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">{copy.selectorHeading}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={copy.selectorHeading}>
          {GLOBAL_VIDEO_LANGUAGE_LIST.map((lang) => {
            const isSelected = selectedVideoLocale === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                aria-pressed={isSelected}
                data-testid={`video-lang-pill-${lang.code}`}
                onClick={() => onSelectVideoLocale(lang.code)}
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-foreground border-border hover:bg-muted/40'
                }`}
              >
                <span aria-hidden="true">{lang.flagEmoji}</span>
                <span>{lang.nativeName}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
