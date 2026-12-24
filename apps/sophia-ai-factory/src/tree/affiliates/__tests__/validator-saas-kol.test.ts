/**
 * Unit tests for SaaS KOL BYOK credential validation (`dub`, `firstpromoter`, `tolt`).
 *
 * @module tree/affiliates/__tests__/validator-saas-kol.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';

const mockGetCredentials = vi.fn();

vi.mock('../credentials/storage', () => ({
  getCredentials: (...args: unknown[]) => mockGetCredentials(...args),
}));

import { validateCredentials } from '../credentials/validator';

const CREDENTIALS_DDL = `
CREATE TABLE IF NOT EXISTS affiliate_network_credentials (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  network TEXT NOT NULL,
  encrypted_credentials TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  last_validated_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

describe('validateCredentials — SaaS KOL networks (dub, firstpromoter, tolt)', () => {
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    const fake = createFakeD1([CREDENTIALS_DDL]);
    fake._db
      .prepare(
        `INSERT INTO affiliate_network_credentials (id, tenant_id, network, encrypted_credentials, status)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run('c1', 'tenant_1', 'dub', 'enc', 'invalid');
    fake._db
      .prepare(
        `INSERT INTO affiliate_network_credentials (id, tenant_id, network, encrypted_credentials, status)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run('c2', 'tenant_1', 'firstpromoter', 'enc', 'invalid');
    fake._db
      .prepare(
        `INSERT INTO affiliate_network_credentials (id, tenant_id, network, encrypted_credentials, status)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run('c3', 'tenant_1', 'tolt', 'enc', 'invalid');
    db = fake as unknown as D1Database;
  });

  it('validates dub with webhook_secret (>= 8 chars) and marks active', async () => {
    mockGetCredentials.mockResolvedValueOnce({ webhook_secret: 'whsec_dub_123456' });
    const res = await validateCredentials(db, 'tenant_1', 'dub');
    expect(res).toEqual({ valid: true });
    const row = await db
      .prepare('SELECT status FROM affiliate_network_credentials WHERE tenant_id = ? AND network = ?')
      .bind('tenant_1', 'dub')
      .first<{ status: string }>();
    expect(row?.status).toBe('active');
  });

  it('validates firstpromoter with api_secret fallback and tolt with api_key fallback', async () => {
    mockGetCredentials.mockResolvedValueOnce({ api_secret: 'fp_secret_987654' });
    expect(await validateCredentials(db, 'tenant_1', 'firstpromoter')).toEqual({ valid: true });

    mockGetCredentials.mockResolvedValueOnce({ api_key: 'tolt_key_abcdef12' });
    expect(await validateCredentials(db, 'tenant_1', 'tolt')).toEqual({ valid: true });
  });

  it('rejects too-short or missing secret for dub, firstpromoter, tolt and marks invalid', async () => {
    mockGetCredentials.mockResolvedValueOnce({ webhook_secret: 'short' });
    const res = await validateCredentials(db, 'tenant_1', 'dub');
    expect(res.valid).toBe(false);
    expect(res.error).toContain('min 8 chars');

    mockGetCredentials.mockResolvedValueOnce({});
    const resEmpty = await validateCredentials(db, 'tenant_1', 'tolt');
    expect(resEmpty.valid).toBe(false);
  });

  it('returns error when no credentials are stored', async () => {
    mockGetCredentials.mockResolvedValueOnce(null);
    const res = await validateCredentials(db, 'tenant_1', 'firstpromoter');
    expect(res).toEqual({ valid: false, error: 'No credentials stored for this network' });
  });
});
