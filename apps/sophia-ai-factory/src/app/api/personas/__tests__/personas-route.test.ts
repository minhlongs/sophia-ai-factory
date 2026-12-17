import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1, type FakeD1 } from '@/seed/testing/fake-d1-sqlite';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockResolveOrgId = vi.fn();
const mockHasWorkspaceRole = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('@/seed/auth/org-resolver', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  hasWorkspaceRole: (...args: unknown[]) => mockHasWorkspaceRole(...args),
}));

import { DELETE, GET, PATCH, POST } from '../route';

const PERSONA_PROFILES_DDL = `CREATE TABLE IF NOT EXISTS persona_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  niche TEXT NOT NULL DEFAULT 'saas_global',
  heygen_avatar_look_id TEXT,
  elevenlabs_voice_id TEXT,
  anchor_stack_json TEXT NOT NULL DEFAULT '[]',
  contrarian_thesis TEXT NOT NULL DEFAULT '',
  tone_rules_json TEXT NOT NULL DEFAULT '{}',
  production_mode INTEGER NOT NULL DEFAULT 1 CHECK(production_mode IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

function makeJsonRequest(method: string, url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeRawRequest(method: string, url: string, rawBody: string): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: rawBody,
  });
}

describe('/api/personas route', () => {
  let fakeDb: FakeD1;

  beforeEach(() => {
    vi.clearAllMocks();
    fakeDb = createFakeD1([PERSONA_PROFILES_DDL]);
    mockGetCurrentUser.mockResolvedValue({ id: 'user_1', email: 'kol@example.com' });
    mockGetD1.mockResolvedValue(fakeDb as unknown as D1Database);
    mockResolveOrgId.mockResolvedValue(null);
    mockHasWorkspaceRole.mockResolvedValue(true);
  });

  describe('unauthenticated requests', () => {
    beforeEach(() => {
      mockGetCurrentUser.mockResolvedValue(null);
    });

    it('returns 401 on GET, POST, PATCH, and DELETE', async () => {
      const getRes = await GET();
      expect(getRes.status).toBe(401);
      expect(await getRes.json()).toEqual({ error: 'Unauthorized' });

      const postRes = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'alex-saas',
          displayName: 'Alex SaaS',
        }),
      );
      expect(postRes.status).toBe(401);

      const patchRes = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: 'p_1',
          displayName: 'Updated',
        }),
      );
      expect(patchRes.status).toBe(401);

      const deleteRes = await DELETE(
        new NextRequest('https://app.test/api/personas?id=p_1', { method: 'DELETE' }),
      );
      expect(deleteRes.status).toBe(401);
    });
  });

  describe('database unavailable', () => {
    beforeEach(() => {
      mockGetD1.mockResolvedValue(null);
    });

    it('returns 503 on GET, POST, PATCH, and DELETE when getD1 returns null', async () => {
      const getRes = await GET();
      expect(getRes.status).toBe(503);
      expect(await getRes.json()).toEqual({ error: 'Database unavailable' });

      const postRes = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'alex-saas',
          displayName: 'Alex SaaS',
        }),
      );
      expect(postRes.status).toBe(503);

      const patchRes = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: 'p_1',
          displayName: 'Updated',
        }),
      );
      expect(patchRes.status).toBe(503);

      const deleteRes = await DELETE(
        new NextRequest('https://app.test/api/personas?id=p_1', { method: 'DELETE' }),
      );
      expect(deleteRes.status).toBe(503);
    });
  });

  describe('organization RBAC enforcement', () => {
    beforeEach(() => {
      mockResolveOrgId.mockResolvedValue('org_42');
      mockHasWorkspaceRole.mockResolvedValue(false);
    });

    it('allows GET (200) for org member without ADMIN role, but blocks POST/PATCH/DELETE (403)', async () => {
      const getRes = await GET();
      expect(getRes.status).toBe(200);
      expect(await getRes.json()).toEqual({ personas: [] });
      expect(mockHasWorkspaceRole).not.toHaveBeenCalled();

      const postRes = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'org-kol',
          displayName: 'Org KOL',
        }),
      );
      expect(postRes.status).toBe(403);
      expect(await postRes.json()).toEqual({ error: 'Forbidden' });
      expect(mockHasWorkspaceRole).toHaveBeenCalledWith('org_42', 'user_1', 'ADMIN', fakeDb);

      const patchRes = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: 'p_1',
          displayName: 'Blocked',
        }),
      );
      expect(patchRes.status).toBe(403);

      const deleteRes = await DELETE(
        new NextRequest('https://app.test/api/personas?id=p_1', { method: 'DELETE' }),
      );
      expect(deleteRes.status).toBe(403);
    });

    it('permits full CRUD for org ADMIN scoped to org tenantId', async () => {
      mockHasWorkspaceRole.mockResolvedValue(true);

      const createRes = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'org-admin-kol',
          displayName: 'Org Admin KOL',
        }),
      );
      expect(createRes.status).toBe(201);
      const createdBody = (await createRes.json()) as {
        persona: { id: string; tenantId: string; slug: string };
      };
      expect(createdBody.persona.tenantId).toBe('org_42');
      expect(createdBody.persona.slug).toBe('org-admin-kol');

      const listRes = await GET();
      expect(listRes.status).toBe(200);
      const listBody = (await listRes.json()) as { personas: Array<{ id: string }> };
      expect(listBody.personas).toHaveLength(1);
      expect(listBody.personas[0].id).toBe(createdBody.persona.id);
    });
  });

  describe('solo user full CRUD and error handling', () => {
    it('creates, lists, updates, and deletes personas and handles validation/conflict/not-found errors', async () => {
      // Invalid JSON on POST -> 400
      const badJsonPost = await POST(
        makeRawRequest('POST', 'https://app.test/api/personas', '{not-json'),
      );
      expect(badJsonPost.status).toBe(400);
      expect(await badJsonPost.json()).toEqual({ error: 'Invalid JSON body' });

      // Zod validation error on POST -> 400
      const invalidSlugPost = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'INVALID SLUG!!',
          displayName: '',
        }),
      );
      expect(invalidSlugPost.status).toBe(400);
      const zodErrBody = (await invalidSlugPost.json()) as {
        error: string;
        details: Array<{ path: string; message: string }>;
      };
      expect(zodErrBody.error).toBe('Validation failed');
      expect(zodErrBody.details.length).toBeGreaterThan(0);

      // Valid POST -> 201
      const createRes1 = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'maya-devtools',
          displayName: 'Maya DevTools',
          niche: 'devtools',
          contrarianThesis: 'Most AI wrappers die in 90 days.',
        }),
      );
      expect(createRes1.status).toBe(201);
      const created1 = (await createRes1.json()) as {
        persona: { id: string; tenantId: string; slug: string; displayName: string };
      };
      expect(created1.persona.tenantId).toBe('user_1');
      expect(created1.persona.slug).toBe('maya-devtools');
      expect(mockHasWorkspaceRole).not.toHaveBeenCalled();

      // Duplicate slug on POST -> 409
      const dupPost = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'maya-devtools',
          displayName: 'Duplicate Maya',
        }),
      );
      expect(dupPost.status).toBe(409);
      const dupBody = (await dupPost.json()) as { error: string; code: string };
      expect(dupBody.code).toBe('PERSONA_SLUG_CONFLICT');

      // Create a second persona for PATCH conflict testing
      const createRes2 = await POST(
        makeJsonRequest('POST', 'https://app.test/api/personas', {
          slug: 'liam-saas',
          displayName: 'Liam SaaS',
        }),
      );
      expect(createRes2.status).toBe(201);
      const created2 = (await createRes2.json()) as { persona: { id: string } };

      // GET -> 200 with both personas
      const getRes = await GET();
      expect(getRes.status).toBe(200);
      const listBody = (await getRes.json()) as { personas: Array<{ id: string }> };
      expect(listBody.personas).toHaveLength(2);

      // PATCH invalid JSON -> 400
      const badJsonPatch = await PATCH(
        makeRawRequest('PATCH', 'https://app.test/api/personas', '{bad'),
      );
      expect(badJsonPatch.status).toBe(400);
      expect(await badJsonPatch.json()).toEqual({ error: 'Invalid JSON body' });

      // PATCH non-object JSON (array) -> 400
      const arrayPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', ['not', 'an', 'object']),
      );
      expect(arrayPatch.status).toBe(400);
      expect(await arrayPatch.json()).toEqual({ error: 'Request body must be a JSON object' });

      // PATCH missing id -> 400
      const missingIdPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', { displayName: 'No ID' }),
      );
      expect(missingIdPatch.status).toBe(400);
      expect(await missingIdPatch.json()).toEqual({ error: 'Persona id is required' });

      // PATCH not found -> 404
      const notFoundPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: 'nonexistent-id',
          displayName: 'Ghost',
        }),
      );
      expect(notFoundPatch.status).toBe(404);
      expect(await notFoundPatch.json()).toEqual({ error: 'Persona not found' });

      // PATCH Zod validation error -> 400
      const zodPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: created1.persona.id,
          slug: 'BAD SLUG',
        }),
      );
      expect(zodPatch.status).toBe(400);
      expect(((await zodPatch.json()) as { error: string }).error).toBe('Validation failed');

      // PATCH valid update -> 200
      const validPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: created1.persona.id,
          displayName: 'Maya DevTools Pro',
          productionMode: false,
        }),
      );
      expect(validPatch.status).toBe(200);
      const updatedBody = (await validPatch.json()) as {
        persona: { id: string; displayName: string; productionMode: boolean };
      };
      expect(updatedBody.persona.displayName).toBe('Maya DevTools Pro');
      expect(updatedBody.persona.productionMode).toBe(false);

      // PATCH duplicate slug -> 409
      const dupSlugPatch = await PATCH(
        makeJsonRequest('PATCH', 'https://app.test/api/personas', {
          id: created2.persona.id,
          slug: 'maya-devtools',
        }),
      );
      expect(dupSlugPatch.status).toBe(409);
      expect(((await dupSlugPatch.json()) as { code: string }).code).toBe('PERSONA_SLUG_CONFLICT');

      // DELETE missing id -> 400
      const missingIdDelete = await DELETE(
        new NextRequest('https://app.test/api/personas', { method: 'DELETE' }),
      );
      expect(missingIdDelete.status).toBe(400);
      expect(await missingIdDelete.json()).toEqual({ error: 'Query parameter "id" is required' });

      // DELETE not found -> 404
      const notFoundDelete = await DELETE(
        new NextRequest('https://app.test/api/personas?id=missing-id', { method: 'DELETE' }),
      );
      expect(notFoundDelete.status).toBe(404);
      expect(await notFoundDelete.json()).toEqual({ error: 'Persona not found' });

      // DELETE valid -> 200
      const validDelete = await DELETE(
        new NextRequest(`https://app.test/api/personas?id=${created1.persona.id}`, {
          method: 'DELETE',
        }),
      );
      expect(validDelete.status).toBe(200);
      expect(await validDelete.json()).toEqual({ deleted: true, id: created1.persona.id });

      // Confirm only second persona remains
      const finalGet = await GET();
      expect(finalGet.status).toBe(200);
      const finalBody = (await finalGet.json()) as { personas: Array<{ id: string }> };
      expect(finalBody.personas).toHaveLength(1);
      expect(finalBody.personas[0].id).toBe(created2.persona.id);
    });
  });
});
