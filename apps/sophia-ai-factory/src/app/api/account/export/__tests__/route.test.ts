import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getD1: vi.fn(),
  loggerWarn: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mocks.loggerWarn,
    info: vi.fn(),
    error: vi.fn(),
  },
}));

import { GET, POST, TENANT_SCOPED_TABLES } from '../route';

function makeRequest(method: 'GET' | 'POST' = 'GET'): NextRequest {
  return new NextRequest('https://sophia.example.com/api/account/export', { method });
}

describe('/api/account/export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({
      id: 'user-1',
      tenantId: 'tenant-1',
      email: 'ceo@example.com',
    });
  });

  it('returns 401 when user is not authenticated', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 503 when D1 database binding is unavailable', async () => {
    mocks.getD1.mockResolvedValueOnce(null);
    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Database unavailable' });
  });

  it('uses explicit column allowlists (no SELECT *) and excludes token/credential columns', async () => {
    const preparedSqls: string[] = [];
    const runMock = vi.fn().mockResolvedValue({ meta: { changes: 1 } });

    const prepareMock = vi.fn((sql: string) => {
      preparedSqls.push(sql);
      return {
        bind: vi.fn(() => ({
          all: vi.fn(async () => {
            if (sql.includes('FROM publishing_channels')) {
              return {
                results: [
                  {
                    id: 'ch-1',
                    tenant_id: 'tenant-1',
                    user_id: 'user-1',
                    provider: 'youtube',
                    external_account_id: 'ext-1',
                    display_name: 'My Channel',
                    expires_at: 1800000000,
                    status: 'active',
                    created_at: 1700000000,
                    updated_at: 1700000000,
                  },
                ],
              };
            }
            if (sql.includes('FROM sessions')) {
              return {
                results: [
                  {
                    id: 'sess-1',
                    user_id: 'user-1',
                    expires_at: '2027-01-01T00:00:00Z',
                    ip_address: '1.2.3.4',
                    user_agent: 'Mozilla/5.0',
                    created_at: '2026-12-01T00:00:00Z',
                    updated_at: '2026-12-01T00:00:00Z',
                  },
                ],
              };
            }
            return { results: [] };
          }),
          run: runMock,
        })),
      };
    });

    mocks.getD1.mockResolvedValue({ prepare: prepareMock });

    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toBe(
      'attachment; filename="account-export-tenant-1.json"',
    );

    const body = (await res.json()) as {
      tenantId: string;
      userId: string;
      tables: Array<{ table: string; rows: Record<string, unknown>[] }>;
    };

    expect(body.tenantId).toBe('tenant-1');
    expect(body.userId).toBe('user-1');
    expect(body.tables).toHaveLength(TENANT_SCOPED_TABLES.length);

    // Ensure no query ever uses SELECT *
    const selectSqls = preparedSqls.filter((sql) => sql.startsWith('SELECT '));
    expect(selectSqls).toHaveLength(TENANT_SCOPED_TABLES.length);
    for (const sql of selectSqls) {
      expect(sql).not.toMatch(/SELECT\s+\*/i);
    }

    // Verify sensitive columns are excluded from SQL for publishing_channels, sessions, and users
    const pubChannelSql = selectSqls.find((s) => s.includes('FROM publishing_channels')) ?? '';
    expect(pubChannelSql).not.toContain('access_token');
    expect(pubChannelSql).not.toContain('refresh_token');

    const sessionsSql = selectSqls.find((s) => s.includes('FROM sessions')) ?? '';
    expect(sessionsSql).not.toMatch(/\btoken\b/);
    expect(sessionsSql).not.toContain('refresh_token');
    expect(sessionsSql).not.toContain('secret');

    const usersSql = selectSqls.find((s) => s.includes('FROM users')) ?? '';
    expect(usersSql).not.toContain('password_hash');
    expect(usersSql).not.toContain('magic_link_token');

    // Verify exported JSON excludes token columns
    const channelsEntry = body.tables.find((t) => t.table === 'publishing_channels');
    expect(channelsEntry?.rows).toHaveLength(1);
    expect(channelsEntry?.rows[0]).not.toHaveProperty('access_token');
    expect(channelsEntry?.rows[0]).not.toHaveProperty('refresh_token');

    const sessionsEntry = body.tables.find((t) => t.table === 'sessions');
    expect(sessionsEntry?.rows).toHaveLength(1);
    expect(sessionsEntry?.rows[0]).not.toHaveProperty('token');
    expect(sessionsEntry?.rows[0]).not.toHaveProperty('refresh_token');
  });

  it('handles POST, falls back to user.id when tenantId is absent, and tolerates table/audit errors', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-only', email: 'u@example.com' });

    const prepareMock = vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        all: vi.fn(async () => {
          if (sql.includes('FROM audit_log')) {
            throw new Error('no such column: tenant_id');
          }
          return { results: undefined };
        }),
        run: vi.fn(async () => {
          throw new Error('audit insert failed');
        }),
      })),
    }));

    mocks.getD1.mockResolvedValueOnce({ prepare: prepareMock });

    const res = await POST(makeRequest('POST'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      tenantId: string;
      tables: Array<{ table: string; rows: unknown[] }>;
    };
    expect(body.tenantId).toBe('user-only');
    expect(body.tables.find((t) => t.table === 'audit_log')?.rows).toEqual([]);
  });
});
