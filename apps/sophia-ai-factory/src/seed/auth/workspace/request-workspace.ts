/**
 * Canonical Request Workspace Resolver
 *
 * Resolves and validates the active workspace for an authenticated request
 * using explicit selectors, active_org_id cookie, or membership lookup.
 *
 * Layer: seed/auth
 */

import type { D1Client, D1Database } from '@/seed/db/client';
import { rethrowUnlessMissingTable } from '@/seed/auth/org-resolver/d1-org-queries';
import { logger } from '@/seed/utils/logger-utility';
import { resolveClient } from './tenant-resolver';

export interface ResolveRequestWorkspaceInput {
  userId: string;
  headers?: Headers;
  cookies?: { get(name: string): { value: string } | undefined };
  explicitWorkspaceId?: string | null;
  isMutation?: boolean;
  db?: D1Database | D1Client | null;
}

export interface ResolvedRequestWorkspace {
  ok: true;
  workspaceId: string;
  role: string;
  isSolo: boolean;
}

export interface ResolveRequestWorkspaceError {
  ok: false;
  status: 403 | 409;
  code: 'WORKSPACE_FORBIDDEN' | 'WORKSPACE_CONTEXT_AMBIGUOUS';
  error: string;
}

export type ResolveRequestWorkspaceResult =
  | ResolvedRequestWorkspace
  | ResolveRequestWorkspaceError;

interface OrgMemberRow {
  org_id: string;
  role: string;
}

interface OrgMemberRoleRow {
  role: string;
}

function normalizeSelector(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function lookupMembershipRole(
  client: D1Client,
  orgId: string,
  userId: string,
): Promise<string | null> {
  try {
    const row = await client
      .prepare('SELECT role FROM org_members WHERE org_id = ?1 AND user_id = ?2 LIMIT 1')
      .bind(orgId, userId)
      .first<OrgMemberRoleRow>();

    if (!row) {
      return null;
    }

    return typeof row.role === 'string' && row.role.trim().length > 0
      ? row.role.trim()
      : '';
  } catch (error) {
    logger.warn('[security] request_workspace_membership_lookup_error', {
      orgId,
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    rethrowUnlessMissingTable(error);
    return null;
  }
}

const WORKSPACE_FORBIDDEN_RESULT: ResolveRequestWorkspaceError = {
  ok: false,
  status: 403,
  code: 'WORKSPACE_FORBIDDEN',
  error: 'Access denied to requested workspace',
};

async function listUserOrgMemberships(client: D1Client, userId: string): Promise<OrgMemberRow[]> {
  try {
    const res = await client
      .prepare('SELECT org_id, role FROM org_members WHERE user_id = ?1 ORDER BY created_at ASC')
      .bind(userId)
      .all<OrgMemberRow>();

    return (res?.results ?? []).filter((row) => Boolean(row?.org_id));
  } catch (error) {
    logger.warn('[security] request_workspace_list_error', {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    rethrowUnlessMissingTable(error);
    return [];
  }
}

function buildOrgMembershipResult(row: OrgMemberRow): ResolvedRequestWorkspace {
  return {
    ok: true,
    workspaceId: row.org_id,
    role: typeof row.role === 'string' ? row.role.trim() : '',
    isSolo: false,
  };
}

export async function resolveRequestWorkspace(
  input: ResolveRequestWorkspaceInput,
): Promise<ResolveRequestWorkspaceResult> {
  const userId = normalizeSelector(input.userId);
  if (!userId) return WORKSPACE_FORBIDDEN_RESULT;

  const client = resolveClient(input.db ?? undefined);

  // Step 1: Explicit workspace selector (param or request headers)
  const explicitCandidate =
    normalizeSelector(input.explicitWorkspaceId) ??
    normalizeSelector(input.headers?.get('x-org-id')) ??
    normalizeSelector(input.headers?.get('x-workspace-id'));

  if (explicitCandidate) {
    const role = await lookupMembershipRole(client, explicitCandidate, userId);
    if (!role) return WORKSPACE_FORBIDDEN_RESULT;
    return { ok: true, workspaceId: explicitCandidate, role, isSolo: false };
  }

  // Step 2: active_org_id cookie selector
  const cookieCandidate = normalizeSelector(input.cookies?.get('active_org_id')?.value);
  if (cookieCandidate) {
    const role = await lookupMembershipRole(client, cookieCandidate, userId);
    if (role) return { ok: true, workspaceId: cookieCandidate, role, isSolo: false };
  }

  // Step 3: Fallback to user's org_members rows ordered by creation time
  const rows = await listUserOrgMemberships(client, userId);
  if (rows.length === 1) return buildOrgMembershipResult(rows[0]);

  if (rows.length > 1) {
    if (input.isMutation) {
      return {
        ok: false,
        status: 409,
        code: 'WORKSPACE_CONTEXT_AMBIGUOUS',
        error: 'Multiple workspaces found; specify active workspace',
      };
    }
    return buildOrgMembershipResult(rows[0]);
  }

  return { ok: true, workspaceId: userId, role: 'owner', isSolo: true };
}
