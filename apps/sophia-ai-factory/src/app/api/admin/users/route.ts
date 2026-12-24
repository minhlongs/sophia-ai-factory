/**
 * GET /api/admin/users — paginated/searchable admin user list.
 *
 * Auth: platform admin only via requireAdmin (RBAC).
 * Delegates all data access to @/land/admin/users so behavior is shared
 * across admin clients.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, getD1 } from '@/seed/db/client';
import { requireAdmin } from '@/seed/auth/admin';
import { logger } from '@/seed/utils/logger-utility';
import { listAdminUsers } from '@/land/admin/users';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/land/admin/users/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth instanceof Response) return auth;

  try {
    const db = await getD1();
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Database unavailable' },
        { status: 503 },
      );
    }
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get('page')) || DEFAULT_PAGE;
    const pageSize = Number(searchParams.get('pageSize')) || DEFAULT_PAGE_SIZE;
    const search = searchParams.get('search') ?? undefined;
    const result = await listAdminUsers(createServerClient(db), {
      page,
      pageSize,
      search,
    });
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    logger.error('[admin/users GET] Failed', err instanceof Error ? err : new Error(String(err)));
    return NextResponse.json({ success: false, error: 'Failed to list users' }, { status: 500 });
  }
}
