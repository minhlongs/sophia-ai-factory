/**
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { ZodError } from 'zod';

vi.mock('@/tree/usage-metering', () => ({
  trackUsage: vi.fn().mockResolvedValue(undefined),
  calculateCredits: vi.fn(() => 0),
  startTimer: () => () => 0,
}));

import { FailureKind } from '@/seed/types/failure-kind';
import {
  assertProductionPersonaAvatar,
  isPublicStockAvatarId,
} from '@/tree/video/persona/persona-guard';
import {
  HEYGEN_LOOKS_URL,
  createHeyGenVideo,
  resetDefaultHeyGenLookCache,
} from '@/land/video/templates/heygen-helpers';
import { HeyGenClient } from '@/land/heygen/client/heygen-service';
import {
  PersonaSlugConflictError,
  createPersona,
  deletePersona,
  getPersonaById,
  getPersonaBySlug,
  listPersonasByTenant,
  updatePersona,
} from '@/land/personas/persona-vault-service';

const PUBLIC_STOCK_ID = 'e0e84faea390465896db75a83be45085';
const CUSTOM_LOOK_ID = 'custom_kol_look_9a8b7c6d';

interface StoredPersonaRow {
  id: string;
  tenant_id: string;
  slug: string;
  display_name: string;
  niche: string;
  heygen_avatar_look_id: string | null;
  elevenlabs_voice_id: string | null;
  anchor_stack_json: string;
  contrarian_thesis: string;
  tone_rules_json: string;
  production_mode: number;
  created_at: string;
  updated_at: string;
}

function createInMemoryPersonaD1(): D1Database {
  const rows = new Map<string, StoredPersonaRow>();

  const wrapStmt = (sql: string, bound: unknown[] = []) => {
    const normalized = sql.replace(/\s+/g, ' ').trim();
    return {
      bind: (...args: unknown[]) => wrapStmt(sql, args),
      first: async <T = unknown>(): Promise<T | null> => {
        if (normalized.includes('WHERE id = ? AND tenant_id = ?')) {
          const [id, tenantId] = bound as [string, string];
          const row = rows.get(id);
          return (row && row.tenant_id === tenantId ? { ...row } : null) as T | null;
        }
        if (normalized.includes('WHERE slug = ?')) {
          const [slug] = bound as [string];
          const found = [...rows.values()].find((r) => r.slug === slug);
          return (found ? { ...found } : null) as T | null;
        }
        return null;
      },
      all: async <T = unknown>(): Promise<{ results: T[] }> => {
        if (normalized.includes('WHERE tenant_id = ?')) {
          const [tenantId] = bound as [string];
          const matched = [...rows.values()]
            .filter((r) => r.tenant_id === tenantId)
            .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
            .map((r) => ({ ...r }));
          return { results: matched as T[] };
        }
        return { results: [] };
      },
      run: async () => {
        if (normalized.startsWith('INSERT INTO persona_profiles')) {
          const [
            id,
            tenant_id,
            slug,
            display_name,
            niche,
            heygen_avatar_look_id,
            elevenlabs_voice_id,
            anchor_stack_json,
            contrarian_thesis,
            tone_rules_json,
            production_mode,
            created_at,
            updated_at,
          ] = bound as [
            string,
            string,
            string,
            string,
            string,
            string | null,
            string | null,
            string,
            string,
            string,
            number,
            string,
            string,
          ];
          if ([...rows.values()].some((r) => r.slug === slug)) {
            throw new Error('UNIQUE constraint failed: persona_profiles.slug');
          }
          rows.set(id, {
            id,
            tenant_id,
            slug,
            display_name,
            niche,
            heygen_avatar_look_id,
            elevenlabs_voice_id,
            anchor_stack_json,
            contrarian_thesis,
            tone_rules_json,
            production_mode,
            created_at,
            updated_at,
          });
          return { success: true, meta: { changes: 1 } };
        }

        if (normalized.startsWith('UPDATE persona_profiles')) {
          const [
            slug,
            display_name,
            niche,
            heygen_avatar_look_id,
            elevenlabs_voice_id,
            anchor_stack_json,
            contrarian_thesis,
            tone_rules_json,
            production_mode,
            updated_at,
            id,
            tenant_id,
          ] = bound as [
            string,
            string,
            string,
            string | null,
            string | null,
            string,
            string,
            string,
            number,
            string,
            string,
            string,
          ];
          const existing = rows.get(id);
          if (!existing || existing.tenant_id !== tenant_id) {
            return { success: true, meta: { changes: 0 } };
          }
          if ([...rows.values()].some((r) => r.slug === slug && r.id !== id)) {
            throw new Error('UNIQUE constraint failed: persona_profiles.slug');
          }
          rows.set(id, {
            ...existing,
            slug,
            display_name,
            niche,
            heygen_avatar_look_id,
            elevenlabs_voice_id,
            anchor_stack_json,
            contrarian_thesis,
            tone_rules_json,
            production_mode,
            updated_at,
          });
          return { success: true, meta: { changes: 1 } };
        }

        if (normalized.startsWith('DELETE FROM persona_profiles')) {
          const [id, tenantId] = bound as [string, string];
          const existing = rows.get(id);
          if (!existing || existing.tenant_id !== tenantId) {
            return { success: true, meta: { changes: 0 } };
          }
          rows.delete(id);
          return { success: true, meta: { changes: 1 } };
        }

        return { success: true, meta: { changes: 0 } };
      },
    };
  };

  return { prepare: (sql: string) => wrapStmt(sql) } as unknown as D1Database;
}

describe('persona-guard', () => {
  it('identifies public stock avatar fallback IDs case-insensitively', () => {
    expect(isPublicStockAvatarId(PUBLIC_STOCK_ID)).toBe(true);
    expect(isPublicStockAvatarId(`  ${PUBLIC_STOCK_ID.toUpperCase()}  `)).toBe(true);
    expect(isPublicStockAvatarId(CUSTOM_LOOK_ID)).toBe(false);
    expect(isPublicStockAvatarId('')).toBe(false);
  });

  it('rejects missing, empty, whitespace, and public stock avatar IDs in production mode', () => {
    for (const invalid of [undefined, null, '', '   ', PUBLIC_STOCK_ID, ` ${PUBLIC_STOCK_ID} `]) {
      const res = assertProductionPersonaAvatar({
        productionMode: true,
        avatarLookId: invalid,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('MISSING_CUSTOM_AVATAR');
        expect(res.error.failureKind).toBe(FailureKind.PROVIDER_CAPABILITY_FAILURE);
      }
    }
  });

  it('accepts valid custom avatar look IDs in production mode', () => {
    const res = assertProductionPersonaAvatar({
      productionMode: true,
      avatarLookId: `  ${CUSTOM_LOOK_ID}  `,
      personaId: 'persona-1',
    });
    expect(res).toEqual({ ok: true, value: { avatarLookId: CUSTOM_LOOK_ID } });
  });

  it('allows non-production mode without enforcing a custom avatar', () => {
    const res = assertProductionPersonaAvatar({
      productionMode: false,
      avatarLookId: null,
      personaId: 'persona-preview',
    });
    expect(res).toEqual({ ok: true, value: { avatarLookId: '' } });
  });
});

describe('createHeyGenVideo & HeyGenClient strictCustomAvatar lock', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetDefaultHeyGenLookCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('rejects with 0 fetch calls when strictCustomAvatar is true and avatarId is missing or public stock', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      createHeyGenVideo({
        script: 'Test script',
        apiKey: 'hg-key-1',
        strictCustomAvatar: true,
      }),
    ).rejects.toThrow(/MISSING_CUSTOM_AVATAR/);

    await expect(
      createHeyGenVideo({
        script: 'Test script',
        apiKey: 'hg-key-1',
        avatarId: PUBLIC_STOCK_ID,
        strictCustomAvatar: true,
      }),
    ).rejects.toThrow(/MISSING_CUSTOM_AVATAR/);

    await expect(
      createHeyGenVideo({
        script: 'Test script',
        apiKey: 'hg-key-1',
        personaId: 'persona-kol-1',
      }),
    ).rejects.toThrow(/MISSING_CUSTOM_AVATAR/);

    expect(fetchMock).toHaveBeenCalledTimes(0);
  });

  it('never calls HEYGEN_LOOKS_URL (ownership=public) on HTTP 404 when strictCustomAvatar is true', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'avatar look not found' }), { status: 404 }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      createHeyGenVideo({
        script: 'Strict custom avatar script',
        apiKey: 'hg-key-strict-404',
        avatarId: CUSTOM_LOOK_ID,
        strictCustomAvatar: true,
      }),
    ).rejects.toThrow(/HeyGen createVideo 404/);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(calledUrls).not.toContain(HEYGEN_LOOKS_URL);
    expect(calledUrls.every((u) => !u.includes('ownership=public'))).toBe(true);
  });

  it('HeyGenClient.createVideo rejects public stock avatar before calling HeyGen API when strictCustomAvatar is true', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new HeyGenClient('hg-key-client', 'PREMIUM', 'user-1');
    await expect(
      client.createVideo({
        avatarId: PUBLIC_STOCK_ID,
        voiceId: 'voice-1',
        script: 'Hello',
        strictCustomAvatar: true,
      }),
    ).rejects.toThrow(/MISSING_CUSTOM_AVATAR/);

    expect(fetchMock).toHaveBeenCalledTimes(0);
  });

  it('HeyGenClient.listAvatars supports private ownership query and defaults to public', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [{ id: CUSTOM_LOOK_ID, name: 'My KOL' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new HeyGenClient('hg-key-list', 'PREMIUM', 'user-1');
    const priv = await client.listAvatars({ ownership: 'private' });
    expect(priv).toHaveLength(1);
    expect(priv[0]?.avatar_id).toBe(CUSTOM_LOOK_ID);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/avatars/looks?ownership=private&limit=20');

    await client.listAvatars();
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/avatars/looks?ownership=public&limit=20');
  });
});

describe('persona-vault-service D1 CRUD roundtrip', () => {
  it('supports create, getById, getBySlug, list, update, delete, tenant isolation, and slug uniqueness', async () => {
    const d1 = createInMemoryPersonaD1();

    const created = await createPersona(d1, 'tenant-a', {
      slug: 'alex-saas-kol',
      displayName: 'Alex SaaS KOL',
      niche: 'b2b_saas',
      heygenAvatarLookId: CUSTOM_LOOK_ID,
      elevenlabsVoiceId: 'el_voice_123',
      anchorStack: [
        {
          id: 'offer-1',
          name: 'PostHog',
          category: 'analytics',
          tagline: 'Open-source product analytics',
          recurringPct: 30,
        },
      ],
      contrarianThesis: 'Stop paying $2k/mo for fragmented analytics.',
      toneRules: {
        voiceStyle: 'direct_founder',
        catchphrases: ['Here is the receipt'],
        pacingWpm: 165,
      },
      productionMode: true,
    });

    expect(created.tenantId).toBe('tenant-a');
    expect(created.slug).toBe('alex-saas-kol');
    expect(created.heygenAvatarLookId).toBe(CUSTOM_LOOK_ID);
    expect(created.productionMode).toBe(true);
    expect(created.anchorStack).toHaveLength(1);

    const byId = await getPersonaById(d1, 'tenant-a', created.id);
    expect(byId?.id).toBe(created.id);
    expect(byId?.toneRules.pacingWpm).toBe(165);

    // Tenant isolation: tenant-b cannot read, update, or delete tenant-a's persona
    expect(await getPersonaById(d1, 'tenant-b', created.id)).toBeNull();
    expect(await updatePersona(d1, 'tenant-b', created.id, { displayName: 'Hijack' })).toBeNull();
    expect(await deletePersona(d1, 'tenant-b', created.id)).toBe(false);

    const bySlug = await getPersonaBySlug(d1, 'alex-saas-kol');
    expect(bySlug?.id).toBe(created.id);

    const listed = await listPersonasByTenant(d1, 'tenant-a');
    expect(listed).toHaveLength(1);
    expect(await listPersonasByTenant(d1, 'tenant-b')).toHaveLength(0);

    // Duplicate slug rejected across tenants
    await expect(
      createPersona(d1, 'tenant-b', {
        slug: 'alex-saas-kol',
        displayName: 'Duplicate Slug',
      }),
    ).rejects.toBeInstanceOf(PersonaSlugConflictError);

    // Zod validation error on invalid slug
    await expect(
      createPersona(d1, 'tenant-a', {
        slug: 'INVALID SLUG!',
        displayName: 'Bad',
      }),
    ).rejects.toBeInstanceOf(ZodError);

    // Update (partial PATCH must preserve omitted anchorStack, contrarianThesis, niche, toneRules)
    const updated = await updatePersona(d1, 'tenant-a', created.id, {
      displayName: 'Alex SaaS KOL v2',
      productionMode: false,
    });
    expect(updated?.displayName).toBe('Alex SaaS KOL v2');
    expect(updated?.productionMode).toBe(false);
    expect(updated?.heygenAvatarLookId).toBe(CUSTOM_LOOK_ID);
    expect(updated?.anchorStack).toHaveLength(created.anchorStack.length);
    expect(updated?.contrarianThesis).toBe(created.contrarianThesis);
    expect(updated?.niche).toBe(created.niche);

    // Second partial PATCH omitting productionMode must preserve productionMode: false
    const updatedAgain = await updatePersona(d1, 'tenant-a', created.id, {
      displayName: 'Alex SaaS KOL v3',
    });
    expect(updatedAgain?.displayName).toBe('Alex SaaS KOL v3');
    expect(updatedAgain?.productionMode).toBe(false);

    // Delete
    expect(await deletePersona(d1, 'tenant-a', created.id)).toBe(true);
    expect(await getPersonaById(d1, 'tenant-a', created.id)).toBeNull();
    expect(await deletePersona(d1, 'tenant-a', created.id)).toBe(false);
  });
});
