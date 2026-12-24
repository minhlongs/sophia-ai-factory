/**
 * Unit Economics Dashboard Submodule: Locale-Aware Formatters.
 * Layer: forest (Presentation utility)
 *
 * @module forest/economics/dashboard/formatters
 */

export type DashboardLocale = 'vi' | 'en';

export function resolveIntlLocale(locale: DashboardLocale): 'vi-VN' | 'en-US' {
  return locale === 'vi' ? 'vi-VN' : 'en-US';
}

export function formatDashboardInteger(value: number, locale: DashboardLocale): string {
  return value.toLocaleString(resolveIntlLocale(locale));
}

export function formatDashboardDecimal(
  value: number,
  locale: DashboardLocale,
  fractionDigits = 1
): string {
  return value.toLocaleString(resolveIntlLocale(locale), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatDashboardCurrencyUsd(
  value: number,
  locale: DashboardLocale,
  fractionDigits = 2
): string {
  const formatted = value.toLocaleString(resolveIntlLocale(locale), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return locale === 'vi' ? `${formatted} USD` : `$${formatted}`;
}

export function formatDashboardPercent(
  value: number,
  locale: DashboardLocale,
  fractionDigits = 1
): string {
  return `${formatDashboardDecimal(value, locale, fractionDigits)}%`;
}

export function formatDashboardRatio(value: number, locale: DashboardLocale): string {
  return `${formatDashboardDecimal(value, locale, 2)}x`;
}
