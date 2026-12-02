import { describe, it, expect } from 'vitest';
import { normalizeWorkspaceRole, hasMinimumRole } from '../roles';

describe('workspace roles security — fail-closed role normalization', () => {
  it.each([
    'billing_manager',
    'unknown_role',
    'superadmin',
    '',
    '   ',
    null,
    undefined,
  ])('normalizes unknown/unsupported role %j to lowest privilege VIEWER', (input) => {
    expect(normalizeWorkspaceRole(input)).toBe('VIEWER');
  });

  it('denies VIEWER, MEMBER, OPERATOR, ADMIN, and OWNER checks for unknown/unsupported roles', () => {
    const untrustedRoles: Array<string | null | undefined> = [
      'billing_manager',
      'unknown_role',
      '',
      null,
      undefined,
    ];

    for (const role of untrustedRoles) {
      expect(hasMinimumRole(role, 'VIEWER')).toBe(false);
      expect(hasMinimumRole(role, 'MEMBER')).toBe(false);
      expect(hasMinimumRole(role, 'OPERATOR')).toBe(false);
      expect(hasMinimumRole(role, 'ADMIN')).toBe(false);
      expect(hasMinimumRole(role, 'OWNER')).toBe(false);
    }
    expect(hasMinimumRole('OWNER', 'unknown_required_role')).toBe(false);
  });

  it('preserves canonical creator operational capabilities without granting ADMIN', () => {
    expect(normalizeWorkspaceRole('creator')).toBe('OPERATOR');
    expect(hasMinimumRole('creator', 'VIEWER')).toBe(true);
    expect(hasMinimumRole('creator', 'MEMBER')).toBe(true);
    expect(hasMinimumRole('creator', 'OPERATOR')).toBe(true);
    expect(hasMinimumRole('creator', 'ADMIN')).toBe(false);
  });

  it('preserves known valid role mappings (case-insensitive, trimmed)', () => {
    expect(normalizeWorkspaceRole('owner')).toBe('OWNER');
    expect(normalizeWorkspaceRole(' ADMIN ')).toBe('ADMIN');
    expect(normalizeWorkspaceRole('Operator')).toBe('OPERATOR');
    expect(normalizeWorkspaceRole('member')).toBe('MEMBER');
    expect(normalizeWorkspaceRole('VIEWER')).toBe('VIEWER');
  });
});
