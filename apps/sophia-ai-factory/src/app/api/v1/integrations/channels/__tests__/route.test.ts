import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetCurrentUserFromHeaders = vi.fn();
const mockResolveRequestWorkspace = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: (...args: unknown[]) => mockGetCurrentUserFromHeaders(...args),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: (...args: unknown[]) => mockResolveRequestWorkspace(...args),
  hasMinimumRole: (role: string, minRole: string) => {
    const rank: Record<string, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };
    return (rank[role] ?? 0) >= (rank[minRole] ?? 0);
  },
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: <T extends (...args: never[]) => unknown>(handler: T) => handler,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { GET, DELETE } from '../route';

interface StoredChannelRow {
  id: string;
  tenant_id: string;
  provider: string;
  external_account_id: string | null;
  display_name: string | null;
  status: string;
  expires_at: number | null;
  access_token: string;
  refresh_token: string | null;
  refreshing_at: number | null;
  updated_at: number;
}

interface StoredTelegramRow {
  paired_by: string;
  first_name: string | null;
}

function createMockD1(initialChannels: StoredChannelRow[], initialTelegram: StoredTelegramRow[] = []) {
  const channels = initialChannels.map((row) => ({ ...row }));
  const telegramRows = initialTelegram.map((row) => ({ ...row }));

  const db = {
    channels,
    prepare: vi.fn((sql: string) => ({
      bind: (...params: unknown[]) => ({
        all: async <T = unknown>() => {
          if (sql.includes('FROM publishing_channels')) {
            const tenantId = String(params[0]);
            const matched = channels
              .filter((r) => r.tenant_id === tenantId && r.status !== 'disconnected')
              .sort((a, b) => {
                if (a.provider !== b.provider) return a.provider.localeCompare(b.provider);
                const aActive = a.status === 'active' ? 1 : 0;
                const bActive = b.status === 'active' ? 1 : 0;
                if (aActive !== bActive) return bActive - aActive;
                return b.updated_at - a.updated_at;
              })
              .map((r) => ({
                id: r.id,
                provider: r.provider,
                external_account_id: r.external_account_id,
                display_name: r.display_name,
                status: r.status,
                expires_at: r.expires_at,
              }));
            return { results: matched as T[] };
          }
          return { results: [] as T[] };
        },
        first: async <T = unknown>() => {
          if (sql.includes('FROM telegram_paired_chats')) {
            const pairedBy = String(params[0]);
            const found = telegramRows.find((r) => r.paired_by === pairedBy);
            return (found ? { first_name: found.first_name } : null) as T | null;
          }
          return null;
        },
        run: async () => {
          if (sql.includes('UPDATE publishing_channels')) {
            const nowSec = Number(params[0]);
            const channelId = String(params[1]);
            const tenantId = String(params[2]);
            let changes = 0;
            for (const row of channels) {
              if (row.id === channelId && row.tenant_id === tenantId) {
                row.status = 'disconnected';
                row.access_token = '';
                row.refresh_token = null;
                row.refreshing_at = null;
                row.updated_at = nowSec;
                changes += 1;
              }
            }
            return { meta: { changes } };
          }
          return { meta: { changes: 0 } };
        },
      }),
    })),
  };

  return db;
}

function makeRequest(url: string, method: 'GET' | 'DELETE' = 'GET', headers?: Record<string, string>) {
  return new NextRequest(url, { method, headers });
}

describe('GET / DELETE /api/v1/integrations/channels', () => {
  const cfSym = Symbol.for('__cloudflare-context__');

  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as Record<string, unknown>).__env;
    delete (globalThis as Record<symbol, unknown>)[cfSym];
  });

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__env;
    delete (globalThis as Record<symbol, unknown>)[cfSym];
  });

  it('rejects unauthenticated GET and DELETE requests with 401 (including auth lookup throw)', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce(null);
    const getRes = await GET(makeRequest('https://sophia.test/api/v1/integrations/channels'));
    expect(getRes.status).toBe(401);
    expect(await getRes.json()).toEqual({ error: 'Unauthorized' });

    mockGetCurrentUserFromHeaders.mockRejectedValueOnce(new Error('session store down'));
    const delRes = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-1', 'DELETE'),
    );
    expect(delRes.status).toBe(401);
    expect(await delRes.json()).toEqual({ error: 'Unauthorized' });
  });

  it('rejects invalid workspace on GET and DELETE with workspace status and code', async () => {
    const db = createMockD1([]);
    (globalThis as Record<string, unknown>).__env = { DB: db };
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u1@test.dev' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: false,
      status: 403,
      code: 'WORKSPACE_ACCESS_DENIED',
      error: 'Invalid workspace context',
    });

    const getRes = await GET(
      makeRequest('https://sophia.test/api/v1/integrations/channels', 'GET', {
        'x-workspace-id': 'ws-invalid',
      }),
    );
    expect(getRes.status).toBe(403);
    expect(await getRes.json()).toEqual({
      error: 'Invalid workspace context',
      code: 'WORKSPACE_ACCESS_DENIED',
    });

    const delRes = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-1', 'DELETE', {
        'x-workspace-id': 'ws-invalid',
      }),
    );
    expect(delRes.status).toBe(403);
    expect(await delRes.json()).toEqual({
      error: 'Invalid workspace context',
      code: 'WORKSPACE_ACCESS_DENIED',
    });
  });

  it('enforces same-user cross-workspace isolation on GET and DELETE', async () => {
    const db = createMockD1([
      {
        id: 'ch-ws-a',
        tenant_id: 'ws-a',
        provider: 'youtube',
        external_account_id: 'yt-a',
        display_name: 'Workspace A YT',
        status: 'active',
        expires_at: 1900000000,
        access_token: 'secret-token-a',
        refresh_token: 'refresh-token-a',
        refreshing_at: null,
        updated_at: 100,
      },
      {
        id: 'ch-ws-b',
        tenant_id: 'ws-b',
        provider: 'youtube',
        external_account_id: 'yt-b',
        display_name: 'Workspace B YT',
        status: 'active',
        expires_at: 1900000000,
        access_token: 'secret-token-b',
        refresh_token: 'refresh-token-b',
        refreshing_at: null,
        updated_at: 200,
      },
    ]);
    (globalThis as Record<string, unknown>).__env = { DB: db };
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-shared', email: 'u@test.dev' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-b',
      role: 'OWNER',
      isSolo: false,
    });

    // GET in ws-b must only return ws-b accounts, never ws-a
    const getRes = await GET(makeRequest('https://sophia.test/api/v1/integrations/channels'));
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { accounts: Array<{ channelId: string }> };
    expect(getBody.accounts.map((a) => a.channelId)).toEqual(['ch-ws-b']);

    // DELETE of ws-a channel while active workspace is ws-b must return 404 and leave ws-a untouched
    const delRes = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-ws-a', 'DELETE'),
    );
    expect(delRes.status).toBe(404);
    expect(await delRes.json()).toEqual({
      error: 'Channel not found in active workspace',
      code: 'CHANNEL_NOT_FOUND',
    });

    const wsARow = db.channels.find((c) => c.id === 'ch-ws-a');
    expect(wsARow?.status).toBe('active');
    expect(wsARow?.access_token).toBe('secret-token-a');
  });

  it('lists multiple accounts of the same provider and redacts all OAuth secrets', async () => {
    const db = createMockD1(
      [
        {
          id: 'ch-yt-expired',
          tenant_id: 'ws-1',
          provider: 'youtube',
          external_account_id: 'yt-ext-1',
          display_name: 'Old YT',
          status: 'expired',
          expires_at: 1700000000,
          access_token: 'super-secret-access-1',
          refresh_token: 'super-secret-refresh-1',
          refreshing_at: 1700000001,
          updated_at: 300,
        },
        {
          id: 'ch-yt-active',
          tenant_id: 'ws-1',
          provider: 'youtube',
          external_account_id: 'yt-ext-2',
          display_name: 'Main YT',
          status: 'active',
          expires_at: 1999999999,
          access_token: 'super-secret-access-2',
          refresh_token: 'super-secret-refresh-2',
          refreshing_at: null,
          updated_at: 200,
        },
        {
          id: 'ch-yt-disconnected',
          tenant_id: 'ws-1',
          provider: 'youtube',
          external_account_id: 'yt-ext-3',
          display_name: 'Disconnected YT',
          status: 'disconnected',
          expires_at: null,
          access_token: '',
          refresh_token: null,
          refreshing_at: null,
          updated_at: 400,
        },
      ],
      [{ paired_by: 'user-1', first_name: 'SophiaCEO' }],
    );
    (globalThis as Record<symbol, unknown>)[cfSym] = { env: { DB: db } };
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u1@test.dev' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-1',
      role: 'OWNER',
      isSolo: true,
    });

    const res = await GET(makeRequest('https://sophia.test/api/v1/integrations/channels'));
    expect(res.status).toBe(200);
    const rawText = await res.text();
    const body = JSON.parse(rawText) as {
      accounts: Array<{
        channelId: string;
        provider: string;
        externalAccountId: string | null;
        displayName: string | null;
        status: string;
        expiresAt: number | null;
      }>;
      channels: Array<{
        provider: string;
        connected: boolean;
        display_name: string | null;
        status: string | null;
      }>;
    };

    // Both non-disconnected YouTube accounts returned; disconnected excluded
    expect(body.accounts).toHaveLength(2);
    expect(body.accounts.map((a) => a.channelId)).toEqual(['ch-yt-active', 'ch-yt-expired']);

    // Provider summary prefers active account and includes paired Telegram
    const ytSummary = body.channels.find((c) => c.provider === 'youtube');
    expect(ytSummary).toEqual({
      provider: 'youtube',
      connected: true,
      display_name: 'Main YT',
      status: 'active',
    });
    const tgSummary = body.channels.find((c) => c.provider === 'telegram');
    expect(tgSummary).toEqual({
      provider: 'telegram',
      connected: true,
      display_name: 'SophiaCEO',
      status: 'active',
    });

    // Strict secret redaction check
    expect(rawText).not.toContain('super-secret-access-1');
    expect(rawText).not.toContain('super-secret-access-2');
    expect(rawText).not.toContain('super-secret-refresh-1');
    expect(rawText).not.toContain('super-secret-refresh-2');
    expect(rawText).not.toContain('access_token');
    expect(rawText).not.toContain('refresh_token');
    expect(rawText).not.toContain('refreshing_at');
  });

  it('disconnects only the targeted single account and clears its tokens', async () => {
    const db = createMockD1([
      {
        id: 'ch-fb-1',
        tenant_id: 'ws-1',
        provider: 'facebook',
        external_account_id: 'page-1',
        display_name: 'Brand Page 1',
        status: 'active',
        expires_at: 1900000000,
        access_token: 'fb-secret-1',
        refresh_token: 'fb-refresh-1',
        refreshing_at: 1800000000,
        updated_at: 100,
      },
      {
        id: 'ch-fb-2',
        tenant_id: 'ws-1',
        provider: 'facebook',
        external_account_id: 'page-2',
        display_name: 'Brand Page 2',
        status: 'active',
        expires_at: 1900000000,
        access_token: 'fb-secret-2',
        refresh_token: 'fb-refresh-2',
        refreshing_at: null,
        updated_at: 100,
      },
    ]);
    (globalThis as Record<string, unknown>).__env = { DB: db };
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u1@test.dev' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-1',
      role: 'ADMIN',
      isSolo: false,
    });

    const res = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-fb-1', 'DELETE'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, channelId: 'ch-fb-1' });

    const disconnected = db.channels.find((c) => c.id === 'ch-fb-1');
    const sibling = db.channels.find((c) => c.id === 'ch-fb-2');
    expect(disconnected?.status).toBe('disconnected');
    expect(disconnected?.access_token).toBe('');
    expect(disconnected?.refresh_token).toBeNull();
    expect(disconnected?.refreshing_at).toBeNull();
    expect(sibling?.status).toBe('active');
    expect(sibling?.access_token).toBe('fb-secret-2');
  });

  it('rejects DELETE from unauthorized workspace role (MEMBER in non-solo workspace)', async () => {
    const db = createMockD1([
      {
        id: 'ch-1',
        tenant_id: 'ws-team',
        provider: 'youtube',
        external_account_id: 'yt-1',
        display_name: 'Team YT',
        status: 'active',
        expires_at: null,
        access_token: 'tok',
        refresh_token: null,
        refreshing_at: null,
        updated_at: 100,
      },
    ]);
    (globalThis as Record<string, unknown>).__env = { DB: db };
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-member', email: 'm@test.dev' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-team',
      role: 'MEMBER',
      isSolo: false,
    });

    const res = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-1', 'DELETE'),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: 'Forbidden: ADMIN or OWNER role required',
      code: 'INSUFFICIENT_WORKSPACE_ROLE',
    });
    expect(db.channels[0]?.status).toBe('active');
  });

  it('rejects missing or whitespace-only channelId with 400 CHANNEL_ID_REQUIRED', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u1@test.dev' });

    const missingRes = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels', 'DELETE'),
    );
    expect(missingRes.status).toBe(400);
    expect(await missingRes.json()).toEqual({
      error: 'Missing required channelId query parameter',
      code: 'CHANNEL_ID_REQUIRED',
    });

    const blankRes = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=%20%20', 'DELETE'),
    );
    expect(blankRes.status).toBe(400);
    expect(await blankRes.json()).toEqual({
      error: 'Missing required channelId query parameter',
      code: 'CHANNEL_ID_REQUIRED',
    });
  });

  it('returns 503 when D1 is unavailable and 500 when D1 queries throw', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u1@test.dev' });

    // No DB binding -> 503
    const get503 = await GET(makeRequest('https://sophia.test/api/v1/integrations/channels'));
    expect(get503.status).toBe(503);
    expect(await get503.json()).toEqual({ error: 'Database unavailable' });

    const del503 = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-1', 'DELETE'),
    );
    expect(del503.status).toBe(503);
    expect(await del503.json()).toEqual({ error: 'Database unavailable' });

    // Throwing DB -> 500
    const brokenDb = {
      prepare: vi.fn(() => ({
        bind: () => ({
          all: async () => {
            throw new Error('D1 read timeout');
          },
          run: async () => {
            throw new Error('D1 write timeout');
          },
        }),
      })),
    };
    (globalThis as Record<string, unknown>).__env = { DB: brokenDb };
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-1',
      role: 'OWNER',
      isSolo: true,
    });

    const get500 = await GET(makeRequest('https://sophia.test/api/v1/integrations/channels'));
    expect(get500.status).toBe(500);
    expect(await get500.json()).toEqual({ error: 'Server error' });

    const del500 = await DELETE(
      makeRequest('https://sophia.test/api/v1/integrations/channels?channelId=ch-1', 'DELETE'),
    );
    expect(del500.status).toBe(500);
    expect(await del500.json()).toEqual({ error: 'Server error' });
  });
});
