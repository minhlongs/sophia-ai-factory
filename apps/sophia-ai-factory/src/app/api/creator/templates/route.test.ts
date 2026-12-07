/** @vitest-environment node */
/**
 * Security & Contract Tests for /api/creator/templates (GET & POST)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  resolveOrgId: vi.fn(),
  createServerClient: vi.fn().mockReturnValue({}),
  getD1: vi.fn(),
  listCreatorTemplates: vi.fn(),
  createCreatorTemplate: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: mocks.resolveOrgId,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
  getD1: mocks.getD1,
}));

vi.mock('@/land/creator/creator-studio-service', () => ({
  listCreatorTemplates: mocks.listCreatorTemplates,
  createCreatorTemplate: mocks.createCreatorTemplate,
}));

vi.mock('@/land/sop-marketplace/availability', () => ({
  CREATOR_MARKETPLACE_V2_ENABLED: true,
  MARKETPLACE_TEMPORARILY_UNAVAILABLE: 'MARKETPLACE_TEMPORARILY_UNAVAILABLE',
  marketplaceTemporarilyUnavailableError: () => ({
    code: 'MARKETPLACE_TEMPORARILY_UNAVAILABLE',
    message: 'Unavailable',
  }),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { GET, POST } from './route';

function makePostRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/creator/templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/api/creator/templates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'creator_1', email: 'c@example.com' });
    mocks.resolveOrgId.mockResolvedValue('org_verified_1');
    mocks.getD1.mockResolvedValue({ prepare: vi.fn() });
    mocks.createCreatorTemplate.mockResolvedValue({
      success: true,
      template: { id: 'tmpl_1', title: 'My Template' },
    });
    mocks.listCreatorTemplates.mockResolvedValue({
      items: [{ id: 'tmpl_1', title: 'My Template' }],
      total: 1,
    });
  });

  describe('POST', () => {
    it('returns 401 when unauthenticated', async () => {
      mocks.getCurrentUser.mockResolvedValue(null);
      const res = await POST(makePostRequest({ title: 'Test' }));
      expect(res.status).toBe(401);
      expect(mocks.getD1).not.toHaveBeenCalled();
    });

    it.each([
      ['tenantId', { title: 'T', tenantId: 'org_victim' }],
      ['tenant_id', { title: 'T', tenant_id: 'org_victim' }],
      ['orgId', { title: 'T', orgId: 'org_victim' }],
      ['org_id', { title: 'T', org_id: 'org_victim' }],
      ['orgIdOverride', { title: 'T', orgIdOverride: 'org_victim' }],
      ['tenantIdOverride', { title: 'T', tenantIdOverride: 'org_victim' }],
    ])('returns 403 IDOR rejection when client supplies %s before DB access', async (_key, payload) => {
      const res = await POST(makePostRequest(payload));
      expect(res.status).toBe(403);
      expect(mocks.getD1).not.toHaveBeenCalled();
      expect(mocks.createCreatorTemplate).not.toHaveBeenCalled();
    });

    it.each([null, '', '   ', 'default', 'sophia-global', 'all', '*', 'org%'])(
      'returns 403 when resolved orgId is invalid (%s) before DB access',
      async (badOrgId) => {
        mocks.resolveOrgId.mockResolvedValue(badOrgId);
        const res = await POST(makePostRequest({ title: 'Valid Template' }));
        expect(res.status).toBe(403);
        expect(mocks.getD1).not.toHaveBeenCalled();
        expect(mocks.createCreatorTemplate).not.toHaveBeenCalled();
      },
    );

    it('returns 201 and uses verified orgId from session on valid creation', async () => {
      const payload = { title: 'Faceless Hook Template', category: 'shorts' };
      const res = await POST(makePostRequest(payload));
      expect(res.status).toBe(201);
      expect(mocks.createCreatorTemplate).toHaveBeenCalledWith(
        expect.anything(),
        'creator_1',
        'org_verified_1',
        payload,
      );
    });
  });

  describe('GET', () => {
    it('returns 403 when query string contains tenant override param', async () => {
      const req = new NextRequest('http://localhost/api/creator/templates?tenantId=org_victim');
      const res = await GET(req);
      expect(res.status).toBe(403);
      expect(mocks.getD1).not.toHaveBeenCalled();
    });

    it('returns 403 when resolved orgId is missing or invalid', async () => {
      mocks.resolveOrgId.mockResolvedValue(null);
      const req = new NextRequest('http://localhost/api/creator/templates');
      const res = await GET(req);
      expect(res.status).toBe(403);
      expect(mocks.getD1).not.toHaveBeenCalled();
    });

    it('returns 200 and passes verified tenantId to listCreatorTemplates', async () => {
      const req = new NextRequest('http://localhost/api/creator/templates?limit=10&offset=0');
      const res = await GET(req);
      expect(res.status).toBe(200);
      expect(mocks.listCreatorTemplates).toHaveBeenCalledWith(
        expect.anything(),
        'creator_1',
        expect.objectContaining({ tenantId: 'org_verified_1', limit: 10, offset: 0 }),
      );
    });
  });
});
