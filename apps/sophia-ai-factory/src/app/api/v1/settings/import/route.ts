/**
 * POST /api/v1/settings/import — bulk-import settings from a JSON payload.
 * Validates each namespace; skips unknown ones. Returns import count and errors.
 * @module app/api/v1/settings/import/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { set } from '@/seed/tenant-settings/registry';
import { SETTINGS_NAMESPACES, SettingsValidationError } from '@/seed/tenant-settings/types';
import type { SettingsNamespace } from '@/seed/tenant-settings/types';
import { validatorFor } from '@/seed/tenant-settings/namespace-validators';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { enforceNamespaceGate } from '../[namespace]/namespace-route-helpers';

export const dynamic = 'force-dynamic';

function getD1(): D1Database | null {
  try {
    const env = (globalThis as unknown as Record<string, Record<string, unknown>>).__env;
    if (env?.DB) return env.DB as D1Database;
    const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (ctx?.env?.DB) return ctx.env.DB as D1Database;
    return null;
  } catch {
    return null;
  }
}

async function importNamespaceEntry(
  db: D1Database,
  userId: string,
  ns: string,
  value: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!SETTINGS_NAMESPACES.includes(ns as SettingsNamespace)) {
    return { ok: false, error: 'Unknown namespace — skipped' };
  }
  const namespace = ns as SettingsNamespace;
  const locked = await enforceNamespaceGate(userId, namespace);
  if (locked) {
    return { ok: false, error: 'FEATURE_LOCKED — skipped' };
  }
  try {
    await set(db, userId, namespace, value, validatorFor(namespace));
    return { ok: true };
  } catch (err) {
    const msg =
      err instanceof SettingsValidationError || err instanceof Error
        ? err.message
        : 'Unknown error';
    return { ok: false, error: msg };
  }
}

export const POST = withRateLimit(async function POST(req: NextRequest) {
  const user = await getCurrentUserFromHeaders(req.headers);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Body must be a JSON object keyed by namespace' },
      { status: 400 },
    );
  }

  const db = await getD1();
  if (!db) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const importErrors: Array<{ namespace: string; error: string }> = [];
  let imported = 0;

  for (const [ns, value] of Object.entries(body as Record<string, unknown>)) {
    const outcome = await importNamespaceEntry(db, user.id, ns, value);
    if (outcome.ok) {
      imported++;
    } else {
      importErrors.push({ namespace: ns, error: outcome.error });
    }
  }

  logger.info('[settings/import] completed', {
    userId: user.id,
    imported,
    errors: importErrors.length,
  });

  return NextResponse.json({ imported, errors: importErrors });
}, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 10 } });
