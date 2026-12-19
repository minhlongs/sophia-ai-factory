import type { NextRequest } from 'next/server';

export type CheckoutLocale = 'vi' | 'en';

/**
 * Resolves buyer locale for checkout redirects and NOWPayments return URLs.
 * Priority: explicit payload/query locale -> NEXT_LOCALE cookie -> x-next-intl-locale header -> Accept-Language -> 'vi'.
 */
export function resolveCheckoutLocale(
  request: NextRequest,
  explicitLocale?: string | null,
): CheckoutLocale {
  if (explicitLocale === 'en' || explicitLocale === 'vi') {
    return explicitLocale;
  }

  const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
  if (cookieLocale === 'en' || cookieLocale === 'vi') {
    return cookieLocale;
  }

  const headerLocale = request.headers.get('x-next-intl-locale');
  if (headerLocale === 'en' || headerLocale === 'vi') {
    return headerLocale;
  }

  const acceptLanguage = request.headers.get('accept-language')?.toLowerCase() ?? '';
  if (acceptLanguage.startsWith('en') || (acceptLanguage.includes('en') && !acceptLanguage.includes('vi'))) {
    return 'en';
  }

  return 'vi';
}
