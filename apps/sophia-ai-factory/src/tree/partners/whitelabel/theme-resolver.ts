/**
 * White-Label Theme Resolution & CSS Variable Generation.
 *
 * Layer: tree/partners/whitelabel
 *
 * @module tree/partners/whitelabel/theme-resolver
 */

import type { PartnerWhitelabelConfig } from '@/tree/partners/types';
import type { UnbrandedAgencyPortalConfig, WhitelabelThemeInput } from './types';
import { validateHexColor, sanitizeUrlForCss } from './color-validator';
import { sanitizeBrandCss } from './css-sanitizer';

const CSS_VAR_KEY_REGEX = /^--[a-zA-Z0-9_-]+$/;

/**
 * Strips characters that could break out of a quoted CSS custom property string
 * or an enclosing `<style>` element (`<`, `>`, `\`, `\r`, `\n`, `"`, control chars).
 */
function sanitizeCssStringValue(value: string): string {
  return value
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[<>"\\\r\n]/g, '');
}

/**
 * Generates dynamic CSS variables for white-label theme injection.
 * Variables generated:
 * - `--brand-primary`
 * - `--brand-secondary`
 * - `--brand-accent`
 * - `--brand-logo-url`
 * - `--brand-favicon`
 * - `--brand-favicon-url`
 * - `--brand-agency-name`
 * - `--brand-support-url`
 * - `--brand-portal-title`
 * - `--primary`
 * - `--primary-foreground`
 * - `--ring`
 */
export function resolveWhitelabelTheme(
  config?:
    | WhitelabelThemeInput
    | Partial<PartnerWhitelabelConfig>
    | Partial<UnbrandedAgencyPortalConfig>
    | null,
): Record<string, string> {
  const cfg = (config ?? null) as WhitelabelThemeInput | null;

  const primaryColor = validateHexColor(
    cfg?.primaryColor ?? cfg?.primary_color,
    '#06b6d4',
  );

  const secondaryColor = validateHexColor(
    cfg?.accentColor ??
      cfg?.accent_color ??
      cfg?.secondaryColor ??
      cfg?.secondary_color,
    '#3b82f6',
  );

  const rawLogo = cfg?.logoUrl ?? cfg?.logo_url;
  const logoUrl = sanitizeUrlForCss(rawLogo);

  const rawFavicon = cfg?.faviconUrl ?? cfg?.favicon_url;
  const faviconUrl = sanitizeUrlForCss(rawFavicon);

  const brandName =
    cfg?.brandName?.trim() ??
    cfg?.brand_name?.trim() ??
    cfg?.agencyName?.trim() ??
    cfg?.agency_name?.trim() ??
    'Agency Client Portal';

  const rawSupport = cfg?.supportUrl ?? cfg?.support_url;
  const supportUrl = sanitizeUrlForCss(rawSupport);

  const portalTitle =
    cfg?.portalTitle?.trim() ??
    cfg?.portal_title?.trim() ??
    brandName;

  return {
    '--brand-primary': primaryColor,
    '--brand-secondary': secondaryColor,
    '--brand-accent': secondaryColor,
    '--brand-logo-url': logoUrl ? `url("${logoUrl}")` : 'none',
    '--brand-favicon': faviconUrl ? `url("${faviconUrl}")` : 'none',
    '--brand-favicon-url': faviconUrl,
    '--brand-agency-name': `"${sanitizeCssStringValue(brandName)}"`,
    '--brand-support-url': supportUrl,
    '--brand-portal-title': `"${sanitizeCssStringValue(portalTitle)}"`,
    '--primary': primaryColor,
    '--primary-foreground': '#ffffff',
    '--ring': primaryColor,
  };
}

/**
 * Generates an unbranded `:root { ... }` CSS block from theme variables and custom CSS.
 */
export function generateThemeCssBlock(
  variables: Record<string, string>,
  customCss?: string | null,
): string {
  const varLines = Object.entries(variables)
    .filter(([key]) => CSS_VAR_KEY_REGEX.test(key))
    .map(([key, val]) => {
      const safeVal = String(val)
        .replace(/<\/style/gi, '')
        .replace(/[<\r\n;{}]/g, '');
      return `  ${key}: ${safeVal};`;
    })
    .join('\n');

  const sanitizedCss = sanitizeBrandCss(customCss);
  const rawBlock = `:root {\n${varLines}\n}${sanitizedCss ? `\n\n/* Agency Custom Styles */\n${sanitizedCss}` : ''}`;

  // Defense-in-depth: prevent any `</style>` breakout from the generated CSS block
  return rawBlock.replace(/<\/style/gi, '').replace(/</g, '');
}
