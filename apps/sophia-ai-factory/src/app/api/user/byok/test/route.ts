/**
 * POST /api/user/byok/test — connect-and-test for stored BYOK key.
 *
 * Pings the provider's lightweight /models or /user endpoint to verify the
 * key the user just stored actually works. Avoids the "first mission fails
 * 30 minutes later" UX problem where regex-only validation accepted a
 * malformed-but-shape-correct key.
 *
 * Body: { provider: 'openrouter' | 'anthropic' | 'elevenlabs' | 'd-id' | 'muapi' }
 * Response: { ok: boolean, status?: number, latencyMs?: number, error?: string }
 *
 * Auth: getCurrentUser. Cap 10/min to discourage probing.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { probeProviderApiKey } from '@/tree/byok/provider-probe';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { logger } from '@/seed/utils/logger-utility';
import { globalRateLimiter, getClientIpIdentifier, createRateLimitResponse } from '@/forest/middleware/rate-limiter';

export const dynamic = 'force-dynamic';

// Hunter remains excluded: its query-string authentication can expose credentials in logs.
const Body = z.object({
  provider: z.enum([
    'openrouter',
    'anthropic',
    'elevenlabs',
    'd-id',
    'muapi',
    'apollo',
    'fal-ai',
    'wavespeed',
    'heygen',
    'replicate',
    'screenshotone',
    'urlbox',
    'shotstack',
    'creatomate',
  ]),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ipRl = globalRateLimiter.checkLimit(
    `byok:test:${getClientIpIdentifier(request)}`,
    { intervalMs: 60_000, maxRequests: 10 },
  );
  if (!ipRl.allowed) return createRateLimitResponse(ipRl);

  const userRl = globalRateLimiter.checkLimit(`byok:test:user:${user.id}`, {
    intervalMs: 60_000,
    maxRequests: 10,
  });
  if (!userRl.allowed) return createRateLimitResponse(userRl);

  const body = await request.json().catch(() => null);
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input', details: parsed.error.flatten() }, { status: 400 });
  }

  const provider = parsed.data.provider;
  const lookup = await lookupUserApiKey(user.id, provider);
  if (lookup.status === 'NOT_CONFIGURED') {
    return NextResponse.json(
      {
        ok: false,
        error: 'Chưa lưu khóa cho nhà cung cấp này / No key stored for this provider',
      },
      { status: 404 },
    );
  }
  if (lookup.status !== 'FOUND') {
    logger.error('[byok/test] Stored key could not be loaded', {
      provider,
      lookupStatus: lookup.status,
    });
    return NextResponse.json(
      {
        ok: false,
        error: 'Tạm thời không thể đọc khóa đã lưu. Vui lòng thử lại. / Unable to load the stored key. Please retry.',
        code: lookup.status,
      },
      { status: 503 },
    );
  }
  const stored = lookup.key;

  const t0 = Date.now();
  try {
    const probe = await probeProviderApiKey(provider, stored);
    return NextResponse.json({
      ok: probe.valid,
      provider,
      status: probe.httpStatus,
      latencyMs: probe.latencyMs,
      ...(!probe.valid ? { error: probe.message } : {}),
    });
  } catch (err) {
    logger.warn('[byok/test] Provider call failed', { provider, error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({
      ok: false,
      latencyMs: Date.now() - t0,
      error: err instanceof Error ? err.message.slice(0, 200) : 'unknown',
    });
  }
}
