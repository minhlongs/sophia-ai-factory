/**
 * RFC 8058 1-Click Unsubscribe Endpoint for ZAi Workstation Release Alerts
 *
 * `GET /api/zai/release-alerts/unsubscribe?uid=<userId>&sig=<hmacHex>`
 * `POST /api/zai/release-alerts/unsubscribe?uid=<userId>&sig=<hmacHex>`
 *
 * Rate-limited and protected by timing-safe HMAC-SHA256 verification.
 * Records opt-out in existing `lifecycle_email_log` table (`zai-cli-update:unsubscribed`).
 *
 * @module app/api/zai/release-alerts/unsubscribe/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { checkRateLimit } from '@/seed/security/sql-rate-limiter';
import {
  verifyZaiReleaseUnsubscribeToken,
  ZAI_RELEASE_UNSUB_TEMPLATE,
} from '@/tree/mcp-video-agent/zai-release-announcement';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) return forwarded.split(',')[0].trim();
  return 'unknown';
}

async function handleUnsubscribe(
  req: NextRequest,
  respondAsHtml: boolean,
): Promise<NextResponse> {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`zai_release_unsub:${ip}`, {
    maxRequests: 30,
    windowSeconds: 60,
    identifier: 'zai_release_unsub',
  });
  if (!rl.success) {
    return NextResponse.json(
      { ok: false, error: 'RATE_LIMITED' },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const url = new URL(req.url);
  const uid = (url.searchParams.get('uid') ?? '').trim();
  const sig = (url.searchParams.get('sig') ?? '').trim();

  if (!uid || !sig || !verifyZaiReleaseUnsubscribeToken(uid, sig)) {
    return NextResponse.json(
      { ok: false, error: 'INVALID_UNSUBSCRIBE_SIGNATURE' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_UNAVAILABLE' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO lifecycle_email_log (user_id, template, sent_at)
         VALUES (?1, ?2, ?3)`,
      )
      .bind(uid, ZAI_RELEASE_UNSUB_TEMPLATE, nowSec)
      .run();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'UNSUBSCRIBE_PERSIST_FAILED' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  if (respondAsHtml) {
    const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sophia AI — Unsubscribed</title></head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#09090b;color:#e4e4e7;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px">
  <div style="max-width:480px;background:#18181b;border:1px solid rgba(167,139,250,0.3);border-radius:16px;padding:28px">
    <h1 style="margin:0 0 12px;font-size:20px;color:#c4b5fd">Đã hủy thông báo bản nâng cấp ZAi</h1>
    <p style="margin:0 0 12px;line-height:1.6;color:#d4d4d8">Bạn đã hủy đăng ký email thông báo nâng cấp ZAi Workstation. Bạn vẫn có thể chạy <code>zai update</code> bất kỳ lúc nào trong terminal.</p>
    <p style="margin:0;line-height:1.6;color:#a1a1aa;font-size:14px">You have been unsubscribed from ZAi Workstation release alert emails. You can still run <code>zai update</code> in your terminal anytime.</p>
  </div>
</body>
</html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  }

  return NextResponse.json(
    { ok: true, unsubscribed: true, template: ZAI_RELEASE_UNSUB_TEMPLATE },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleUnsubscribe(req, true);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handleUnsubscribe(req, false);
}
