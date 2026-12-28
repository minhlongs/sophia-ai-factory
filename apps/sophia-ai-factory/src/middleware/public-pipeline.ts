import { NextResponse, NextRequest } from 'next/server';
import { applyCorsHeaders } from './cors';
import {
  intlMiddleware,
  applySecurityHeaders,
  mergeIntlResponseHeaders,
  SUPPORTED_LOCALES,
} from './middleware-shared-config';
import { handleAeoMarkdownNegotiation } from './aeo-negotiation';

const SUPPORTED_LOCALE_SET: ReadonlySet<string> = new Set(SUPPORTED_LOCALES);

const BARE_AUTH_APP_ROUTES = new Set([
  'dashboard', 'checkout', 'settings', 'products',
  'payments', 'admin', 'affiliates', 'affiliate-portal',
  'subscribers', 'webhook', 'investor-room',
]);

function stripLocalePrefix(pathname: string) {
  const parts = pathname.split('/');
  if (
    parts.length >= 3 &&
    SUPPORTED_LOCALE_SET.has(parts[1]) &&
    BARE_AUTH_APP_ROUTES.has(parts[2])
  ) {
    const rest = parts.slice(2).join('/').replace(/\/+$/, '');
    if (
      rest === 'settings/system-health' ||
      rest === 'settings/usage' ||
      rest === 'settings/white-label' ||
      rest === 'checkout/failure' ||
      rest.startsWith('affiliates/invite/')
    ) {
      return null;
    }
    return pathname.replace(/^\/[^/]+/, '');
  }
  return null;
}

const BARE_REDIRECTS: Record<string, string> = {
  '/dashboard/login': '/login',
  '/dashboard/signup': '/signup',
};

const KOL_TOOLKIT_ROUTE_RE =
  /^\/(?:(en|vi)\/)?(c\/[a-zA-Z0-9][a-zA-Z0-9_-]{1,80}(\/md)?)\/?$/;

const REF_ROUTE_CODE_RE = /^\/(?:(en|vi)\/)?ref\/([a-zA-Z0-9_-]{1,64})\/?$/;

function attachPartnerRefCookieIfApplicable(pathname: string, response: NextResponse): void {
  const match = pathname.match(REF_ROUTE_CODE_RE);
  if (!match?.[2]) return;
  response.cookies.set('sophia_ref', match[2], {
    path: '/',
    maxAge: 90 * 24 * 60 * 60,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
  });
}

function handlePartnerRefRoute(
  request: NextRequest,
  requestHeaders: Headers,
  nonce: string,
  needsCsrfSeed: boolean,
): NextResponse | null {
  const match = request.nextUrl.pathname.match(REF_ROUTE_CODE_RE);
  if (!match) return null;

  const localePrefix = match[1];
  const refCode = match[2];
  if (localePrefix) {
    requestHeaders.set('x-next-intl-locale', localePrefix);
  } else {
    const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
    if (cookieLocale === 'vi' || cookieLocale === 'en') {
      requestHeaders.set('x-next-intl-locale', cookieLocale);
    }
  }

  let res: NextResponse;
  if (!localePrefix && request.nextUrl.pathname === `/ref/${refCode}`) {
    res = NextResponse.next({ request: { headers: requestHeaders } });
  } else {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = `/ref/${refCode}`;
    res = NextResponse.rewrite(targetUrl, { request: { headers: requestHeaders } });
  }

  if (localePrefix) {
    res.cookies.set('NEXT_LOCALE', localePrefix, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  }
  attachPartnerRefCookieIfApplicable(request.nextUrl.pathname, res);
  applySecurityHeaders(res, nonce, needsCsrfSeed);
  return res;
}

function handleKolToolkitRoute(
  request: NextRequest,
  requestHeaders: Headers,
  nonce: string,
  needsCsrfSeed: boolean,
): NextResponse | null {
  const match = request.nextUrl.pathname.match(KOL_TOOLKIT_ROUTE_RE);
  if (!match) return null;

  const localePrefix = match[1];
  const strippedPath = match[2];
  const isMdPath = Boolean(match[3]);
  const accept = (request.headers.get('accept') ?? '').toLowerCase();
  const wantsMarkdown =
    accept.includes('text/markdown') || accept.includes('text/x-markdown');

  let res: NextResponse;
  if (isMdPath) {
    if (!localePrefix && request.nextUrl.pathname === `/${strippedPath}`) {
      res = NextResponse.next({ request: { headers: requestHeaders } });
    } else {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = `/${strippedPath}`;
      res = NextResponse.rewrite(targetUrl, { request: { headers: requestHeaders } });
    }
  } else if (wantsMarkdown) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = `/${strippedPath}/md`;
    res = NextResponse.rewrite(targetUrl, { request: { headers: requestHeaders } });
    res.headers.set('Vary', 'Accept');
  } else if (!localePrefix && request.nextUrl.pathname === `/${strippedPath}`) {
    res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set('Vary', 'Accept');
  } else {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = `/${strippedPath}`;
    res = NextResponse.rewrite(targetUrl, { request: { headers: requestHeaders } });
    res.headers.set('Vary', 'Accept');
  }

  applySecurityHeaders(res, nonce, needsCsrfSeed);
  return res;
}

function resolveDirectRedirect(path: string): string | null {
  if (BARE_REDIRECTS[path]) return BARE_REDIRECTS[path];
  // Canonical onboarding redirect: /setup-wizard → /[locale]/setup
  if (path === '/setup-wizard' || path === '/setup-wizard/') return '/vi/setup';
  const setupWizardMatch = path.match(/^\/([^/]+)\/setup-wizard\/?$/);
  if (setupWizardMatch && SUPPORTED_LOCALE_SET.has(setupWizardMatch[1])) {
    return `/${setupWizardMatch[1]}/setup`;
  }
  return null;
}

function buildBareAuthBypassResponse(
  request: NextRequest,
  requestHeaders: Headers,
  stripped: string | null,
  localeForCookie: string | null,
  nonce: string,
  needsCsrfSeed: boolean,
): NextResponse {
  if (!localeForCookie) {
    const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
    if (cookieLocale === 'vi' || cookieLocale === 'en') {
      requestHeaders.set('x-next-intl-locale', cookieLocale);
    }
  }
  const bypass = stripped
    ? NextResponse.rewrite(new URL(stripped, request.url), { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  if (localeForCookie) {
    bypass.cookies.set('NEXT_LOCALE', localeForCookie, { path: '/', maxAge: 31536000 });
  }
  applySecurityHeaders(bypass, nonce, needsCsrfSeed);
  return bypass;
}

export async function handlePublicPipeline(
  request: NextRequest,
  origin: string | null,
  requestHeaders: Headers,
  nonce: string,
  needsCsrfSeed: boolean,
): Promise<NextResponse> {
  const directRedirect = resolveDirectRedirect(request.nextUrl.pathname);
  if (directRedirect) {
    const redirectRes = applyCorsHeaders(NextResponse.redirect(new URL(directRedirect, request.url)), origin);
    applySecurityHeaders(redirectRes, nonce, needsCsrfSeed);
    return redirectRes;
  }

  // Public KOL toolkit pages (/c/[slug] and /c/[slug]/md, bare or locale-prefixed)
  // bypass AEO markdown rewrite and next-intl 307 redirects.
  const kolToolkitRes = handleKolToolkitRoute(request, requestHeaders, nonce, needsCsrfSeed);
  if (kolToolkitRes) return kolToolkitRes;

  // Public partner referral landing pages (/ref/[code] and /[locale]/ref/[code])
  // bypass next-intl 307 redirects that would otherwise 404 under non-localized app/ref/[code].
  const partnerRefRes = handlePartnerRefRoute(request, requestHeaders, nonce, needsCsrfSeed);
  if (partnerRefRes) return partnerRefRes;

  // Dual-Read AEO/GEO Markdown negotiation (runs before next-intl 307 redirects)
  const aeoRes = handleAeoMarkdownNegotiation(request, requestHeaders, nonce, needsCsrfSeed);
  if (aeoRes) return aeoRes;

  const stripped = stripLocalePrefix(request.nextUrl.pathname);
  let localeForCookie: string | null = null;
  if (stripped) {
    localeForCookie = request.nextUrl.pathname.split('/')[1];
    const url = request.nextUrl.clone();
    url.pathname = stripped;
    request = new NextRequest(url.toString(), request);
    // Forward the stripped locale so the (app) route group renders the requested
    // language instead of falling back to the default locale.
    requestHeaders.set('x-next-intl-locale', localeForCookie);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const intlRequest = new NextRequest(request.url, {
    headers: requestHeaders,
    method: request.method,
  });
  const intlRes = intlMiddleware(intlRequest);
  const location = intlRes.headers.get('location');

  if (location) {
    const pathLocale = request.nextUrl.pathname.split('/')[1];
    if (BARE_AUTH_APP_ROUTES.has(pathLocale || '')) {
      return buildBareAuthBypassResponse(request, requestHeaders, stripped, localeForCookie, nonce, needsCsrfSeed);
    }
    const redirectRes = applyCorsHeaders(NextResponse.redirect(new URL(location, request.url)), origin);
    mergeIntlResponseHeaders(redirectRes, intlRes, { skipLocation: true });
    attachPartnerRefCookieIfApplicable(request.nextUrl.pathname, redirectRes);
    applySecurityHeaders(redirectRes, nonce, needsCsrfSeed);
    return redirectRes;
  }

  mergeIntlResponseHeaders(response, intlRes);
  attachPartnerRefCookieIfApplicable(request.nextUrl.pathname, response);
  applySecurityHeaders(response, nonce, needsCsrfSeed);
  return response;
}
