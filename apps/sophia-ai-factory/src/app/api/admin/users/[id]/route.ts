/**
 * PATCH /api/admin/users/[id] — admin tier/role promotion.
 *
 * Auth: requireAdmin (RBAC). Returns 401/403 for non-admins.
 * Strengthened: target existence checked explicitly, role changes only when
 * explicitly requested, entitlement readback persisted after mutation,
 * errors propagated (never swallowed), audit event written for every change.
 *
 * Business logic lives in @/land/admin/users (delegated); this route owns only
 * HTTP mapping and error translation so behavior is shared with any future
 * admin clients.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient, getD1 } from '@/seed/db/client';
import { requireAdmin } from '@/seed/auth/admin';
import { logger } from '@/seed/utils/logger-utility';
import { patchAdminUser } from '@/land/admin/users';

export const dynamic = 'force-dynamic';

const PatchSchema = z.object({
  tier: z.enum(['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER']).optional(),
  role: z.enum(['user', 'admin']).optional(),
}).strict();

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request);
  if (auth instanceof Response) return auth;

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'User id required' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input', details: parsed.error.issues }, { status: 400 });
  }
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  try {
    const db = await getD1();
    if (!db) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
    }
    const result = await patchAdminUser(createServerClient(db), auth.user.id, id, parsed.data);
    return NextResponse.json({
      success: result.success,
      userId: result.userId,
      applied: result.applied,
      entitlement: result.entitlement,
    });
  } catch (err) {
    if ((err as { status?: number }).status === 404) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    logger.error('[admin/users PATCH] Failed', err instanceof Error ? err : new Error(String(err)));
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}
