/**
 * Vietnam IP Geo-Block Guard for Edge Middleware.
 * Layer: seed/security
 *
 * Trusts ONLY Cloudflare headers (`cf-ipcountry`, `cf-connecting-ip`).
 * Never reads `x-forwarded-for` or `x-real-ip` for allowlist bypass.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getVnGeoBlockConfig, type VnGeoBlockEffectiveConfig } from './geo-block-config';
import { isIpInAllowlist } from './ip-cidr-matcher';
import {
  GEO_BYPASS_COOKIE_NAME,
  extractCookieValue,
  verifyGeoBypassToken,
} from './geo-block-pass';

const ALWAYS_BYPASS_EXACT = new Set([
  '/api/health',
  '/api/version',
  '/api/inngest',
  '/api/payos/ipn',
  '/api/publishing/media',
  '/api/render/card',
  '/api/geo-bypass/redeem',
  '/api/geo/b2b-vault/unsubscribe',
  '/favicon.ico',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
  '/llms-full.txt',
  '/context.md',
]);

const ALWAYS_BYPASS_PREFIXES = [
  '/_next/',
  '/api/cron/',
  '/api/webhooks/',
  '/api/postback/',
  '/api/publishing/media/',
];

const BLOCKED_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>403 — Region Restricted / Hạn chế khu vực</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090A10;color:#F8F9FC;font-family:system-ui,-apple-system,sans-serif;padding:24px}
    main{max-width:480px;background:#121319;border:1px solid #262835;border-radius:16px;padding:32px}
    h1{margin:0 0 12px;font-size:20px;line-height:1.35}
    p{margin:0 0 12px;font-size:14px;line-height:1.55;color:#CBD5E1}
    code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#F59E0B}
  </style>
</head>
<body>
  <main>
    <h1>Access Restricted / Hạn chế truy cập theo khu vực</h1>
    <p>Access to this service from your current region is restricted.</p>
    <p>Truy cập dịch vụ từ khu vực hiện tại đang bị hạn chế.</p>
    <p>Authorized team &amp; Pilot pass holders on dynamic Vietnam IPs: open your issued <code>/api/geo-bypass/redeem?token=...</code> unlock link once on this browser to set the <code>sophia_geo_pass</code> access cookie automatically.</p>
    <p>Thành viên nội bộ / Pilot dùng IP động tại Việt Nam: mở liên kết <code>/api/geo-bypass/redeem?token=...</code> đã được cấp một lần trên trình duyệt này để tự động lưu cookie <code>sophia_geo_pass</code>.</p>
    <code>GEO_BLOCKED_VN</code>
  </main>
</body>
</html>`;

function normalizePathname(pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const normalized = decoded.replace(/\/{2,}/g, '/').toLowerCase();
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '.' || seg === '..')) {
    return null;
  }
  return normalized;
}

export function isGeoBlockBypassedPath(
  pathname: string,
  blockAffiliateRedirects: boolean,
): boolean {
  const normalized = normalizePathname(pathname);
  if (normalized === null) return false;
  if (ALWAYS_BYPASS_EXACT.has(normalized)) return true;
  if (ALWAYS_BYPASS_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return true;
  if (normalized === '/api/cron') return true;
  if (
    !blockAffiliateRedirects &&
    (normalized === '/api/r' ||
      normalized.startsWith('/api/r/') ||
      /^\/api\/track\/[a-z0-9]{8}$/.test(normalized) ||
      /^(?:\/(?:en|vi))?\/c\/[a-z0-9][a-z0-9_-]{1,80}(\/md)?\/?$/.test(normalized) ||
      /^(?:\/(?:en|vi))?\/ref\/[a-z0-9_-]{1,64}\/?$/.test(normalized) ||
      /^\/api\/geo\/b2b-vault\/out\/[a-z0-9-]{1,120}$/.test(normalized))
  ) {
    return true;
  }
  return false;
}

function buildBlockedResponse(pathname: string): NextResponse {
  const normalized = normalizePathname(pathname) ?? pathname.toLowerCase();
  const isApi = normalized === '/api' || normalized.startsWith('/api/');
  if (isApi) {
    return NextResponse.json(
      { error: 'GEO_BLOCKED_VN', message: 'Access from this region is restricted.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return new NextResponse(BLOCKED_HTML, {
    status: 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

const BEARER_AUTH_RE = /^Bearer\s+\S+$/i;
const ZAI_BEARER_VN_PATHS = new Set([
  '/api/zai/install',
  '/api/zai/cli.mjs',
  '/api/zai/skills',
]);

function isAllowedMcpVnRequest(request: NextRequest, pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (!normalized) return false;
  if (normalized === '/api/mcp') {
    if (request.method.toUpperCase() === 'GET') return true;
    const authHeader = (request.headers.get('authorization') ?? '').trim();
    return BEARER_AUTH_RE.test(authHeader);
  }
  if (ZAI_BEARER_VN_PATHS.has(normalized)) {
    const authHeader = (request.headers.get('authorization') ?? '').trim();
    return BEARER_AUTH_RE.test(authHeader);
  }
  return false;
}

async function isGeoBlockGlobalOpen(): Promise<boolean> {
  if (
    process.env.GEO_BLOCK_GLOBAL_OPEN === 'true' ||
    process.env.GEO_BLOCK_GLOBAL_OPEN === '1'
  ) {
    return true;
  }
  try {
    const mod = await import('@opennextjs/cloudflare');
    const ctx = await mod.getCloudflareContext({ async: true });
    const envVal = (ctx?.env as Record<string, unknown> | undefined)?.GEO_BLOCK_GLOBAL_OPEN;
    return envVal === 'true' || envVal === '1';
  } catch {
    return false;
  }
}

export async function enforceVnGeoBlock(
  request: NextRequest,
  overrideConfig?: VnGeoBlockEffectiveConfig,
): Promise<NextResponse | null> {
  if (!overrideConfig && (await isGeoBlockGlobalOpen())) {
    return null;
  }

  const country = request.headers.get('cf-ipcountry')?.trim().toUpperCase();
  if (country !== 'VN') return null;

  const config = overrideConfig ?? (await getVnGeoBlockConfig());
  if (!config.enabled) return null;

  const { pathname } = request.nextUrl;
  if (isGeoBlockBypassedPath(pathname, config.blockAffiliateRedirects)) {
    return null;
  }

  // Strictly use Cloudflare-authenticated connecting IP; never x-forwarded-for / x-real-ip
  const connectingIp = request.headers.get('cf-connecting-ip')?.trim() ?? null;
  if (isIpInAllowlist(connectingIp, config.effectiveAllowlist)) {
    return null;
  }

  // Allow VN visitors holding a valid, unrevoked, unexpired HMAC-signed geo-bypass cookie
  const passToken = extractCookieValue(request.headers.get('cookie'), GEO_BYPASS_COOKIE_NAME);
  if (passToken && (config.passes?.length ?? 0) > 0) {
    const verifiedPass = await verifyGeoBypassToken(passToken, config.passes);
    if (verifiedPass) {
      return null;
    }
  }

  if (isAllowedMcpVnRequest(request, pathname)) {
    return null;
  }

  return buildBlockedResponse(pathname);
}
