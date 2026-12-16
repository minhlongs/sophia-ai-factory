import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminWithRecentAuth } from '@/seed/auth/require-admin';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { getVnGeoBlockConfig, saveVnGeoBlockPasses } from '@/seed/security/geo-block-config';
import { signGeoBypassToken, type GeoBlockPassEntry } from '@/seed/security/geo-block-pass';
import { toError } from '@/seed/utils/to-error';

export const dynamic = 'force-dynamic';

const MAX_PASSES = 200;
const MS_PER_DAY = 86_400_000;

const createPassSchema = z.object({
  label: z.string().trim().min(1).max(120),
  expiryDays: z.number().int().min(1).max(3650).nullable().optional(),
});

export async function POST(request: NextRequest): Promise<NextResponse | Response> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  let body: z.infer<typeof createPassSchema>;
  try {
    body = createPassSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      { error: 'INVALID_PAYLOAD', message: toError(error).message },
      { status: 400 },
    );
  }

  const now = new Date();
  const id = crypto.randomUUID();
  const expiresAt =
    typeof body.expiryDays === 'number'
      ? new Date(now.getTime() + body.expiryDays * MS_PER_DAY).toISOString()
      : null;

  let token: string;
  try {
    token = await signGeoBypassToken(id);
  } catch {
    return NextResponse.json(
      {
        error: 'SIGNING_SECRET_UNAVAILABLE',
        message: 'Geo-bypass signing secret is not configured.',
      },
      { status: 503 },
    );
  }

  const config = await getVnGeoBlockConfig({ bypassCache: true });
  if (config.passes.length >= MAX_PASSES) {
    return NextResponse.json(
      {
        error: 'PASS_LIMIT_REACHED',
        message: `Maximum of ${MAX_PASSES} geo-bypass passes reached.`,
      },
      { status: 400 },
    );
  }

  const pass: GeoBlockPassEntry = {
    id,
    label: body.label,
    createdAt: now.toISOString(),
    expiresAt,
    revokedAt: null,
  };
  const nextPasses = [pass, ...config.passes];
  const persisted = await saveVnGeoBlockPasses(nextPasses, auth.user.id);
  if (!persisted) {
    return NextResponse.json(
      { error: 'STORE_UNAVAILABLE', message: 'Platform config store is unavailable.' },
      { status: 503 },
    );
  }

  const redeemUrl = `${getDefaultPublicOrigin()}/api/geo-bypass/redeem?token=${encodeURIComponent(token)}`;
  return NextResponse.json(
    { pass, redeemUrl },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function DELETE(request: NextRequest): Promise<NextResponse | Response> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  const id = request.nextUrl.searchParams.get('id')?.trim() ?? '';
  if (!id) {
    return NextResponse.json(
      { error: 'MISSING_PASS_ID', message: 'Query parameter "id" is required.' },
      { status: 400 },
    );
  }

  const config = await getVnGeoBlockConfig({ bypassCache: true });
  const existing = config.passes.find((entry) => entry.id === id);
  if (!existing) {
    return NextResponse.json(
      { error: 'PASS_NOT_FOUND', message: 'Geo-bypass pass not found.' },
      { status: 404 },
    );
  }

  if (existing.revokedAt !== null) {
    return NextResponse.json({ ok: true, passes: config.passes });
  }

  const revokedAt = new Date().toISOString();
  const nextPasses = config.passes.map((entry) =>
    entry.id === id ? { ...entry, revokedAt } : entry,
  );
  const persisted = await saveVnGeoBlockPasses(nextPasses, auth.user.id);
  if (!persisted) {
    return NextResponse.json(
      { error: 'STORE_UNAVAILABLE', message: 'Platform config store is unavailable.' },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, passes: nextPasses });
}
