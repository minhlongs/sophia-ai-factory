/**
 * Tenant Scope Execution Primitive
 *
 * Layer: seed/auth
 */

import { logger } from '@/seed/utils/logger-utility';
import {
  hasMinimumRole,
  InsufficientWorkspaceRoleError,
  type TenantScopeContext,
  type TenantScopeOptions,
  WorkspaceAccessError,
  WorkspaceNotFoundError,
  type WorkspaceRole,
} from './roles';
import { resolveClient } from './tenant-resolver';
import { requireWorkspaceAccess, requireWorkspaceRole } from './access-verifier';

async function workspaceExistsInDb(
  client: ReturnType<typeof resolveClient>,
  workspaceId: string,
): Promise<boolean> {
  const queries = [
    'SELECT 1 FROM organizations WHERE id = ? LIMIT 1',
    'SELECT 1 FROM org_members WHERE org_id = ? LIMIT 1',
  ];
  for (const sql of queries) {
    try {
      const row = await client.prepare(sql).bind(workspaceId).first();
      if (row !== null && row !== undefined) return true;
    } catch {
      // table may not exist in minimal schemas; try fallback
    }
  }
  return false;
}

/**
 * Executes a scoped callback within a verified workspace tenant boundary.
 * Supports interactive user sessions as well as background workers (Inngest / cron).
 */
export async function withTenantScope<T>(
  options: TenantScopeOptions,
  fn: (scope: TenantScopeContext) => Promise<T>
): Promise<T> {
  const { workspaceId, userId, requiredRole, db } = options;

  if (!workspaceId || typeof workspaceId !== 'string' || workspaceId.trim() === '') {
    logger.warn('[security] workspace_access_denied', {
      workspaceId: workspaceId || '',
      userId,
      reason: 'invalid_workspace_id',
      timestamp: new Date().toISOString(),
    });
    throw new WorkspaceAccessError('Invalid or missing workspaceId', workspaceId || '', userId);
  }

  const client = resolveClient(db);

  if (userId) {
    const membership = requiredRole
      ? await requireWorkspaceRole(workspaceId, userId, requiredRole, client)
      : await requireWorkspaceAccess(workspaceId, userId, client);

    return await fn({ workspaceId, userId, role: membership.role, db: client });
  }

  const exists = await workspaceExistsInDb(client, workspaceId);
  if (!exists) {
    logger.warn('[security] workspace_access_denied', {
      workspaceId,
      reason: 'workspace_not_found',
      timestamp: new Date().toISOString(),
    });
    throw new WorkspaceNotFoundError(`Workspace ${workspaceId} not found`, workspaceId);
  }

  const backgroundRole: WorkspaceRole = 'OPERATOR';
  if (requiredRole && !hasMinimumRole(backgroundRole, requiredRole)) {
    logger.warn('[security] workspace_access_denied', {
      workspaceId,
      requiredRole,
      actualRole: backgroundRole,
      reason: 'insufficient_role',
      timestamp: new Date().toISOString(),
    });
    throw new InsufficientWorkspaceRoleError(
      `Background context has role ${backgroundRole}, but role ${requiredRole} is required for workspace ${workspaceId}`,
      workspaceId,
      requiredRole,
      backgroundRole
    );
  }

  return await fn({ workspaceId, role: backgroundRole, db: client });
}
