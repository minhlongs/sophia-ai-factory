import { NextRequest, NextResponse } from 'next/server';
import { getVnGeoBlockConfig } from '@/seed/security/geo-block-config';
import {
  GEO_BYPASS_COOKIE_NAME,
  computePassMaxAgeSeconds,
  isGeoBypassTokenSyntaxValid,
  verifyGeoBypassToken,
} from '@/seed/security/geo-block-pass';

export const dynamic = 'force-dynamic';

const DEFAULT_REDIRECT_PATH = '/vi/login';

const INVALID_PASS_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>403 — Invalid Bypass Link / Liên kết mở khóa không hợp lệ</title>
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
    <h1>Invalid or Revoked Link / Liên kết không hợp lệ hoặc đã thu hồi</h1>
    <p>This Vietnam geo-bypass link is invalid, expired, or has been revoked by an administrator.</p>
    <p>Liên kết mở khóa truy cập Việt Nam này không hợp lệ, đã hết hạn hoặc đã bị quản trị viên thu hồi.</p>
    <code>INVALID_GEO_PASS</code>
  </main>
</body>
</html>`;

function hasAsciiControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function resolveSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return DEFAULT_REDIRECT_PATH;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return DEFAULT_REDIRECT_PATH;
  }
  if (trimmed.includes('\\') || hasAsciiControlChar(trimmed)) {
    return DEFAULT_REDIRECT_PATH;
  }
  try {
    const parsed = new URL(trimmed, 'https://sophia.local');
    if (
      parsed.origin !== 'https://sophia.local' ||
      !parsed.pathname.startsWith('/') ||
      parsed.pathname.startsWith('//')
    ) {
      return DEFAULT_REDIRECT_PATH;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_REDIRECT_PATH;
  }
}

function buildInvalidPassResponse(request: NextRequest): NextResponse {
  const accept = request.headers.get('accept') ?? '';
  if (accept.includes('application/json')) {
    return NextResponse.json(
      {
        error: 'INVALID_GEO_PASS',
        message:
          'Bypass link is invalid, expired, or has been revoked. / Liên kết mở khóa không hợp lệ, đã hết hạn hoặc đã bị thu hồi.',
      },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return new NextResponse(INVALID_PASS_HTML, {
    status: 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const token = request.nextUrl.searchParams.get('token')?.trim() ?? '';
  if (!isGeoBypassTokenSyntaxValid(token)) {
    return buildInvalidPassResponse(request);
  }

  const config = await getVnGeoBlockConfig({ bypassCache: true });
  const verifiedPass = await verifyGeoBypassToken(token, config.passes);
  if (!verifiedPass) {
    return buildInvalidPassResponse(request);
  }

  const safeNext = resolveSafeNextPath(request.nextUrl.searchParams.get('next'));
  const requestOrigin = new URL(request.url).origin;
  const candidateRedirect = new URL(safeNext, request.url);
  const redirectUrl =
    candidateRedirect.origin === requestOrigin
      ? candidateRedirect
      : new URL(DEFAULT_REDIRECT_PATH, request.url);

  const response = NextResponse.redirect(redirectUrl, { status: 302 });
  response.cookies.set(GEO_BYPASS_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: computePassMaxAgeSeconds(verifiedPass.expiresAt),
  });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
