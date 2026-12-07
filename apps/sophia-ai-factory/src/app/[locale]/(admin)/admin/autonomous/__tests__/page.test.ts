/** @vitest-environment node */
/**
 * Security & Auth Guard Tests for AdminAutonomousPage
 * Covers authentication, DB-verified admin RBAC, strict org resolution, and tenant scoping.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getCurrentUser: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  resolveOrgId: vi.fn(),
  createServerClient: vi.fn().mockReturnValue({}),
  getAutonomousLoopStatusAction: vi.fn(),
  OperationsCockpit: vi.fn(() => null),
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: mocks.isUserAdminWithRole,
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: mocks.resolveOrgId,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/land/autonomous/loop-actions-status', () => ({
  getAutonomousLoopStatusAction: mocks.getAutonomousLoopStatusAction,
}));

vi.mock('@/land/autonomous/operations-cockpit', () => ({
  OperationsCockpit: mocks.OperationsCockpit,
}));

import AdminAutonomousPage, { generateMetadata } from '../page';

describe('AdminAutonomousPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@sophia.test', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mocks.resolveOrgId.mockResolvedValue(' org_admin_1 ');
    mocks.getAutonomousLoopStatusAction.mockResolvedValue({
      success: true,
      data: {
        loopState: {
          id: 'singleton_org_admin_1',
          tenant_id: 'org_admin_1',
          state: 'IDLE',
          current_cycle_id: null,
          consecutive_failures: 0,
          last_error: null,
          consciousness_score: 100,
          daily_mcu_consumed: 0,
          monthly_mcu_consumed: 0,
          daily_spend_cents: 0,
          monthly_spend_cents: 0,
          last_heartbeat_at: 1000,
          version: 1,
          created_at: 1000,
          updated_at: 1000,
        },
        tasks: [],
        recentRuns: [],
        deadLetterTasks: [],
      },
    });
  });

  it('redirects unauthenticated callers to localized login page', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    await expect(
      AdminAutonomousPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('REDIRECT:/vi/login?redirect=/admin/autonomous');
    expect(mocks.getAutonomousLoopStatusAction).not.toHaveBeenCalled();
  });

  it('redirects non-admin callers to dashboard with admin_required error', async () => {
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    await expect(
      AdminAutonomousPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).rejects.toThrow('REDIRECT:/en/dashboard?error=admin_required');
    expect(mocks.resolveOrgId).not.toHaveBeenCalled();
    expect(mocks.getAutonomousLoopStatusAction).not.toHaveBeenCalled();
  });

  it.each([null, '', 'default', 'sophia-global', '*'])(
    'redirects admin callers with missing or invalid orgId (%s) to org_required',
    async (badOrgId) => {
      mocks.resolveOrgId.mockResolvedValue(badOrgId);

      await expect(
        AdminAutonomousPage({ params: Promise.resolve({ locale: 'en' }) }),
      ).rejects.toThrow('REDIRECT:/en/dashboard?error=org_required');
      expect(mocks.getAutonomousLoopStatusAction).not.toHaveBeenCalled();
    },
  );

  it('calls getAutonomousLoopStatusAction with trimmed verified orgId and renders cockpit', async () => {
    const element = await AdminAutonomousPage({ params: Promise.resolve({ locale: 'vi' }) });

    expect(mocks.getAutonomousLoopStatusAction).toHaveBeenCalledWith('org_admin_1');
    expect(element).toBeDefined();
    expect(element.props.children.props.tenantId).toBe('org_admin_1');
  });

  it('falls back to default initialState scoped to verified tenant when action returns no data', async () => {
    mocks.getAutonomousLoopStatusAction.mockResolvedValue({ success: false, error: 'temporary' });

    const element = await AdminAutonomousPage({ params: Promise.resolve({ locale: 'en' }) });

    expect(element.props.children.props.initialState.tenant_id).toBe('org_admin_1');
    expect(element.props.children.props.initialState.id).toBe('singleton_org_admin_1');
  });

  it('generates localized metadata for vi and en', async () => {
    const viMeta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    const enMeta = await generateMetadata({ params: Promise.resolve({ locale: 'en' }) });

    expect(viMeta.title).toContain('Sophia Admin');
    expect(enMeta.title).toContain('Autonomous Operations Cockpit');
  });
});
