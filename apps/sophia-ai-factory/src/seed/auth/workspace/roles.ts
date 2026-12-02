/**
 * Workspace Roles, Hierarchy & Access Errors
 *
 * Layer: seed/auth
 */

import type { D1Client, D1Database } from '@/seed/db/client';

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'OPERATOR' | 'MEMBER' | 'VIEWER';

export const WORKSPACE_ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  OWNER: 50,
  ADMIN: 40,
  OPERATOR: 30,
  MEMBER: 20,
  VIEWER: 10,
} as const;

export const ROLE_HIERARCHY = WORKSPACE_ROLE_HIERARCHY;

/**
 * Parses an input role string into a canonical WorkspaceRole (case-insensitive, trimmed).
 * Maps canonical 5-tier 'CREATOR' to 'OPERATOR' so creators retain operational/publishing
 * capabilities without gaining ADMIN approval privileges.
 * Returns null for unknown, empty, or unsupported roles (fail-closed, zero privilege).
 */
export function parseWorkspaceRole(role: string | null | undefined): WorkspaceRole | null {
  if (!role || typeof role !== 'string') return null;
  const upper = role.trim().toUpperCase();
  if (upper === 'OWNER' || upper === 'ADMIN' || upper === 'OPERATOR' || upper === 'MEMBER' || upper === 'VIEWER') {
    return upper;
  }
  if (upper === 'CREATOR') {
    return 'OPERATOR';
  }
  return null;
}

/**
 * Normalizes input role string to canonical WorkspaceRole (case-insensitive, trimmed).
 * Fails closed to lowest privilege ('VIEWER') for unknown, empty, or unsupported roles.
 */
export function normalizeWorkspaceRole(
  role: string | null | undefined,
  fallback: WorkspaceRole = 'VIEWER'
): WorkspaceRole {
  return parseWorkspaceRole(role) ?? fallback;
}

/**
 * Checks if userRole satisfies the minimum requiredRole according to WORKSPACE_ROLE_HIERARCHY.
 * Fails closed (returns false) whenever userRole or requiredRole is unknown, empty, or nullish.
 */
export function hasMinimumRole(
  userRole: WorkspaceRole | string | null | undefined,
  requiredRole: WorkspaceRole | string | null | undefined
): boolean {
  const parsedUser = parseWorkspaceRole(userRole);
  const parsedReq = parseWorkspaceRole(requiredRole);
  if (!parsedUser || !parsedReq) {
    return false;
  }
  return WORKSPACE_ROLE_HIERARCHY[parsedUser] >= WORKSPACE_ROLE_HIERARCHY[parsedReq];
}

export class WorkspaceAccessError extends Error {
  readonly status: number;
  readonly code: string;
  readonly workspaceId: string;
  readonly userId?: string;

  constructor(
    message: string,
    workspaceId: string,
    userId?: string,
    code: string = 'WORKSPACE_ACCESS_DENIED',
    status: number = 403
  ) {
    super(message);
    this.name = 'WorkspaceAccessError';
    this.status = status;
    this.code = code;
    this.workspaceId = workspaceId;
    this.userId = userId;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class WorkspaceAccessDeniedError extends WorkspaceAccessError {
  constructor(message: string = 'Workspace access denied', workspaceId: string, userId?: string) {
    super(message, workspaceId, userId, 'WORKSPACE_ACCESS_DENIED', 403);
    this.name = 'WorkspaceAccessDeniedError';
  }
}

export class WorkspaceNotFoundError extends WorkspaceAccessError {
  constructor(message: string = 'Workspace not found', workspaceId: string) {
    super(message, workspaceId, undefined, 'WORKSPACE_NOT_FOUND', 404);
    this.name = 'WorkspaceNotFoundError';
  }
}

export class InsufficientWorkspaceRoleError extends WorkspaceAccessError {
  readonly requiredRole: WorkspaceRole;
  readonly actualRole: WorkspaceRole;

  constructor(
    message: string,
    workspaceId: string,
    requiredRole: WorkspaceRole,
    actualRole: WorkspaceRole,
    userId?: string
  ) {
    super(message, workspaceId, userId, 'INSUFFICIENT_WORKSPACE_ROLE', 403);
    this.name = 'InsufficientWorkspaceRoleError';
    this.requiredRole = requiredRole;
    this.actualRole = actualRole;
  }
}

export interface TenantScopeContext {
  readonly workspaceId: string;
  readonly userId?: string;
  readonly role: WorkspaceRole;
  readonly db: D1Client;
}

export interface TenantScopeOptions {
  workspaceId: string;
  userId?: string;
  requiredRole?: WorkspaceRole;
  db?: D1Client | D1Database;
}
