import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  listRulesMock,
  applyPlaybookMock,
  toggleAutoApplyMock,
  createServerClientMock,
  prepareMock,
  bindMock,
  runMock,
} = vi.hoisted(() => ({
  listRulesMock: vi.fn(),
  applyPlaybookMock: vi.fn(),
  toggleAutoApplyMock: vi.fn(),
  createServerClientMock: vi.fn(),
  prepareMock: vi.fn(),
  bindMock: vi.fn(),
  runMock: vi.fn(),
}));

vi.mock('@/forest/patterns', () => ({ listRules: listRulesMock }));
vi.mock('@/land/playbook/playbook-applier', () => ({
  applyPlaybook: applyPlaybookMock,
  toggleAutoApply: toggleAutoApplyMock,
}));
vi.mock('@/seed/db/client', () => ({ createServerClient: createServerClientMock }));

const { executePlaybookRollback, handlePlaybookPostAction } = await import('./playbook-route-helpers');

describe('playbook route ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes the authenticated owner to auto-apply toggles and returns 404 for foreign installs', async () => {
    toggleAutoApplyMock.mockResolvedValue({
      success: false,
      code: 'NOT_FOUND',
      message: 'Installation not found',
    });

    const response = await handlePlaybookPostAction('user-a', {
      action: 'toggle',
      installationId: 'install-b',
      enabled: false,
    });

    expect(toggleAutoApplyMock).toHaveBeenCalledWith('install-b', false, 'user-a');
    expect(response.status).toBe(404);
  });

  it('validates toggle and apply payloads and maps applyPlaybook outcomes', async () => {
    const badToggle = await handlePlaybookPostAction('user-a', { action: 'toggle', installationId: '' });
    expect(badToggle.status).toBe(400);

    const badApply = await handlePlaybookPostAction('user-a', { ruleId: '' });
    expect(badApply.status).toBe(400);

    listRulesMock.mockResolvedValueOnce([]);
    const missingRule = await handlePlaybookPostAction('user-a', { ruleId: 'r-1', templateId: 't-1' });
    expect(missingRule.status).toBe(404);

    listRulesMock.mockResolvedValueOnce([{ id: 'r-1' }]);
    applyPlaybookMock.mockResolvedValueOnce({ success: true, installationId: 'inst-1' });
    const created = await handlePlaybookPostAction('user-a', { ruleId: 'r-1', templateId: 't-1' });
    expect(created.status).toBe(201);

    listRulesMock.mockResolvedValueOnce([{ id: 'r-1' }]);
    applyPlaybookMock.mockResolvedValueOnce({ success: false, code: 'PAYMENT_REQUIRED' });
    const payReq = await handlePlaybookPostAction('user-a', { ruleId: 'r-1', templateId: 't-1' });
    expect(payReq.status).toBe(402);
  });

  it('scopes rollback updates to the authenticated owner and avoids rule mutation when absent', async () => {
    runMock.mockResolvedValue({ meta: { changes: 0 } });
    bindMock.mockReturnValue({ run: runMock });
    prepareMock.mockReturnValue({ bind: bindMock });
    createServerClientMock.mockReturnValue({ prepare: prepareMock });

    const response = await executePlaybookRollback('install-b', 'user-a', 'rule-b');

    expect(response.status).toBe(404);
    expect(prepareMock).toHaveBeenCalledTimes(1);
    expect(prepareMock.mock.calls[0]?.[0]).toContain('WHERE id = ?1 AND user_id = ?2');
    expect(bindMock).toHaveBeenCalledWith('install-b', 'user-a');
  });

  it('scopes playbook_rules rollback_count update by workspace_id = ?2 bound to userId (#447)', async () => {
    const installRun = vi.fn().mockResolvedValue({ meta: { changes: 1 } });
    const installBind = vi.fn().mockReturnValue({ run: installRun });
    const ruleRun = vi.fn().mockResolvedValue({ meta: { changes: 1 } });
    const ruleBind = vi.fn().mockReturnValue({ run: ruleRun });

    prepareMock
      .mockReturnValueOnce({ bind: installBind })
      .mockReturnValueOnce({ bind: ruleBind });
    createServerClientMock.mockReturnValue({ prepare: prepareMock });

    const response = await executePlaybookRollback('install-1', 'user-owner', 'rule-99');

    expect(response.status).toBe(200);
    expect(prepareMock).toHaveBeenCalledTimes(2);
    expect(prepareMock.mock.calls[1]?.[0]).toContain('WHERE id = ?1 AND workspace_id = ?2');
    expect(ruleBind).toHaveBeenCalledWith('rule-99', 'user-owner');
  });

  it('returns 500 when DB is unavailable and tolerates non-fatal rule rollback update errors', async () => {
    createServerClientMock.mockReturnValueOnce(null);
    const noDbRes = await executePlaybookRollback('install-1', 'user-a', 'rule-1');
    expect(noDbRes.status).toBe(500);

    const installBind = vi.fn().mockReturnValue({
      run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
    });
    const failingRuleBind = vi.fn().mockReturnValue({
      run: vi.fn().mockRejectedValue(new Error('non-fatal')),
    });
    prepareMock
      .mockReturnValueOnce({ bind: installBind })
      .mockReturnValueOnce({ bind: failingRuleBind });
    createServerClientMock.mockReturnValueOnce({ prepare: prepareMock });

    const okRes = await executePlaybookRollback('install-1', 'user-a', 'rule-1');
    expect(okRes.status).toBe(200);
  });
});
