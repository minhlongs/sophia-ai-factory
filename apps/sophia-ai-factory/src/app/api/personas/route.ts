import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/org-resolver';
import { hasWorkspaceRole } from '@/seed/auth/workspace-access';
import { getD1, type D1Database } from '@/seed/db/client';
import {
  PersonaSlugConflictError,
  createPersona,
  deletePersona,
  listPersonasByTenant,
  updatePersona,
} from '@/land/personas';

async function resolvePersonaTenant(
  userId: string,
  db: D1Database,
  requireAdminForOrg: boolean,
): Promise<{ ok: true; tenantId: string } | { ok: false; response: NextResponse }> {
  const orgId = await resolveOrgId(userId, db);
  const tenantId = orgId ?? userId;
  if (requireAdminForOrg && tenantId !== userId) {
    const isAdmin = await hasWorkspaceRole(tenantId, userId, 'ADMIN', db);
    if (!isAdmin) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
      };
    }
  }
  return { ok: true, tenantId };
}

function formatZodError(err: ZodError) {
  return {
    error: 'Validation failed',
    details: err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  };
}

export async function GET(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const tenant = await resolvePersonaTenant(user.id, db, false);
  if (!tenant.ok) return tenant.response;

  const personas = await listPersonasByTenant(db, tenant.tenantId);
  return NextResponse.json({ personas });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const tenant = await resolvePersonaTenant(user.id, db, true);
  if (!tenant.ok) return tenant.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const persona = await createPersona(db, tenant.tenantId, body);
    return NextResponse.json({ persona }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(formatZodError(err), { status: 400 });
    }
    if (err instanceof PersonaSlugConflictError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    throw err;
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const tenant = await resolvePersonaTenant(user.id, db, true);
  if (!tenant.ok) return tenant.response;

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ error: 'Persona id is required' }, { status: 400 });
  }

  const { id: _ignoredId, ...patch } = body;
  void _ignoredId;

  try {
    const updated = await updatePersona(db, tenant.tenantId, id, patch);
    if (!updated) {
      return NextResponse.json({ error: 'Persona not found' }, { status: 404 });
    }
    return NextResponse.json({ persona: updated });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(formatZodError(err), { status: 400 });
    }
    if (err instanceof PersonaSlugConflictError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const tenant = await resolvePersonaTenant(user.id, db, true);
  if (!tenant.ok) return tenant.response;

  const id = request.nextUrl.searchParams.get('id')?.trim() ?? '';
  if (!id) {
    return NextResponse.json({ error: 'Query parameter "id" is required' }, { status: 400 });
  }

  const deleted = await deletePersona(db, tenant.tenantId, id);
  if (!deleted) {
    return NextResponse.json({ error: 'Persona not found' }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
