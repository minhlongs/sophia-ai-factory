/**
 * BYOK Vault Security & Tenant Isolation Test Matrix
 *
 * Covers:
 * - Authorized credential creation, resolution, and revocation
 * - Cross-tenant create/resolve/revoke denied (fail-closed)
 * - Unauthorized same-tenant user cannot read another user's key
 * - Revoked / inactive credential cannot be used
 * - Missing encryption key fails closed
 * - Stored synthetic credential is encrypted (not plaintext)
 * - Ciphertext tampering rejected
 * - Missing or invalid BYOK cannot trigger Founder-funded env fallback
 *
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database } from '@/seed/db/client';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  verifyWorkspaceAccess: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/seed/auth/workspace', () => ({
  verifyWorkspaceAccess: mocks.verifyWorkspaceAccess,
}));

import {
  setUserApiKey,
  lookupUserApiKey,
  clearUserApiKey,
  listUserApiKeyProviders,
} from '@/tree/byok/user-api-key-store';
import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import {
  setUserCredential,
  getUserCredential,
  deleteUserCredential,
  TenantAccessDeniedError,
} from '@/tree/credentials/user-credentials-repo';
import { getSafeKey } from '@/tree/credentials/vault';
import type { ProviderConfig } from '@/seed/config/providers/registry';

function createVaultD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS user_api_keys (
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      encrypted_key BLOB NOT NULL,
      key_version INTEGER DEFAULT 1,
      key_validated_at INTEGER,
      cooldown_until INTEGER,
      last_receipt_json TEXT,
      updated_at TEXT,
      PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS user_provider_credentials (
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      encrypted_value TEXT NOT NULL,
      key_version INTEGER DEFAULT 1,
      display_hint TEXT,
      created_at INTEGER,
      updated_at INTEGER,
      last_used_at INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS key_versions (
      id TEXT PRIMARY KEY,
      key_type TEXT NOT NULL,
      version INTEGER NOT NULL,
      encrypted_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      rotated_at TEXT,
      rotated_by TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE(key_type, version)
    );
  `);

  const prepare = (sql: string) => {
    const run = async (...params: unknown[]) => {
      const info = sqlite.prepare(sql).run(...(params as (string | number | Uint8Array | null)[]));
      return { meta: { changes: Number(info.changes) }, success: true };
    };
    const first = async <T = unknown>(...params: unknown[]) => {
      const row = sqlite.prepare(sql).get(...(params as (string | number | Uint8Array | null)[]));
      return (row as T) ?? null;
    };
    const all = async <T = unknown>(...params: unknown[]) => {
      const rows = sqlite.prepare(sql).all(...(params as (string | number | Uint8Array | null)[]));
      return { results: rows as T[], success: true };
    };
    return {
      run: () => run(),
      first: <T = unknown>() => first<T>(),
      all: <T = unknown>() => all<T>(),
      bind: (...params: unknown[]) => ({
        run: () => run(...params),
        first: <T = unknown>() => first<T>(...params),
        all: <T = unknown>() => all<T>(...params),
      }),
    };
  };

  return { sqlite, db: { prepare } as unknown as D1Database };
}

// 32-byte synthetic test master keys (base64 for BYOK, 64-char hex for credentials)
const SYNTHETIC_MASTER_KEY = Buffer.alloc(32, 0x42).toString('base64');
const SYNTHETIC_CRED_HEX_KEY = '42'.repeat(32);

describe('BYOK Vault Security & Tenant Isolation Matrix', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    const created = createVaultD1();
    sqlite = created.sqlite;
    db = created.db;
    mocks.getD1.mockResolvedValue(db);
    mocks.verifyWorkspaceAccess.mockResolvedValue(true);
    process.env.BYOK_ENABLED = '1';
    process.env.BYOK_MASTER_KEY = SYNTHETIC_MASTER_KEY;
    process.env.CREDENTIALS_MASTER_KEY = SYNTHETIC_CRED_HEX_KEY;
    process.env.OPENROUTER_API_KEY = 'sk-founder-platform-secret-never-leak';
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('encrypts synthetic credential at rest (never stored as plaintext) and decrypts for owner', async () => {
    const syntheticSecret = 'sk-synthetic-user-alpha-99999';
    await setUserApiKey('user-a', 'openrouter', syntheticSecret, 'tenant-a');

    // Inspect raw DB row — must NOT contain plaintext
    const rawRow = sqlite
      .prepare('SELECT encrypted_key FROM user_api_keys WHERE user_id = ? AND provider = ?')
      .get('user-a', 'openrouter') as { encrypted_key: Uint8Array };
    expect(rawRow).toBeDefined();
    const rawStr = Buffer.from(rawRow.encrypted_key).toString('utf8');
    expect(rawStr).not.toContain(syntheticSecret);

    // Owner resolves decrypted key
    const lookup = await lookupUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(lookup).toEqual({ status: 'FOUND', key: syntheticSecret });
  });

  it('rejects cross-tenant create, resolve, and revoke (fail-closed)', async () => {
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(
      setUserApiKey('user-a', 'openrouter', 'sk-synthetic-1', 'tenant-other'),
    ).rejects.toThrow(TenantAccessDeniedError);

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    const lookup = await lookupUserApiKey('user-a', 'openrouter', 'tenant-other');
    expect(lookup).toEqual({ status: 'NOT_CONFIGURED' });

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(
      setUserCredential('user-a', 'heygen', 'sk-heygen-1', 'tenant-other'),
    ).rejects.toThrow(TenantAccessDeniedError);

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(
      getUserCredential('user-a', 'heygen', 'tenant-other'),
    ).rejects.toThrow(TenantAccessDeniedError);

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(
      deleteUserCredential('user-a', 'heygen', 'tenant-other'),
    ).rejects.toThrow(TenantAccessDeniedError);
  });

  it('prevents same-tenant user B from resolving user A credential', async () => {
    await setUserApiKey('user-a', 'openrouter', 'sk-user-a-only', 'tenant-shared');

    const userBLookup = await lookupUserApiKey('user-b', 'openrouter', 'tenant-shared');
    expect(userBLookup).toEqual({ status: 'NOT_CONFIGURED' });
  });

  it('rejects ciphertext tampering (AES-GCM auth tag verification)', async () => {
    await setUserApiKey('user-a', 'openrouter', 'sk-synthetic-tamper-test', 'tenant-a');

    // Flip a byte in the stored ciphertext
    const rawRow = sqlite
      .prepare('SELECT encrypted_key FROM user_api_keys WHERE user_id = ? AND provider = ?')
      .get('user-a', 'openrouter') as { encrypted_key: Uint8Array };
    const tampered = new Uint8Array(rawRow.encrypted_key);
    tampered[tampered.length - 1] ^= 0xff;
    sqlite
      .prepare('UPDATE user_api_keys SET encrypted_key = ? WHERE user_id = ? AND provider = ?')
      .run(tampered, 'user-a', 'openrouter');

    const lookup = await lookupUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(lookup.status).toBe('DECRYPT_FAILED');
  });

  it('fails closed when encryption master key is missing', async () => {
    delete process.env.BYOK_MASTER_KEY;
    delete process.env.CREDENTIALS_MASTER_KEY;

    await expect(
      setUserApiKey('user-a', 'openrouter', 'sk-synthetic-nokey', 'tenant-a'),
    ).rejects.toThrow();
  });

  it('revoked credential cannot be resolved', async () => {
    await setUserCredential('user-a', 'heygen', 'sk-heygen-active', 'tenant-a');
    expect(await getUserCredential('user-a', 'heygen', 'tenant-a')).toBe('sk-heygen-active');

    await deleteUserCredential('user-a', 'heygen', 'tenant-a');
    expect(await getUserCredential('user-a', 'heygen', 'tenant-a')).toBeNull();
  });

  it('never falls back to Founder-funded platform env key when user BYOK is missing', async () => {
    const resolved = await resolveUserApiKey('user-without-key', 'openrouter');
    expect(resolved).toBeNull();
    expect(resolved).not.toBe(process.env.OPENROUTER_API_KEY);
  });

  it('vault getSafeKey rejects unauthorized or missing tenant before lookup', async () => {
    const provider = { id: 'heygen', name: 'HeyGen' } as ProviderConfig;

    await expect(getSafeKey('', provider, 'user-a')).rejects.toThrow('Tenant ID is required');

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(getSafeKey('tenant-other', provider, 'user-a')).rejects.toThrow(
      'Tenant access denied',
    );
  });

  it('enforces tenant isolation fail-closed on listUserApiKeyProviders, clearUserApiKey, and empty/null/wildcard tenantId', async () => {
    await setUserApiKey('user-a', 'openrouter', 'sk-list-test', 'tenant-a');

    // Authorized list returns provider
    expect(await listUserApiKeyProviders('user-a', 'tenant-a')).toEqual(['openrouter']);

    // Cross-tenant list returns empty
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    expect(await listUserApiKeyProviders('user-a', 'tenant-other')).toEqual([]);

    // Empty / null / wildcard tenantId fails closed on list, lookup, set, and clear
    for (const badTenant of ['', '   ', 'all', 'ALL', '*', null]) {
      expect(await listUserApiKeyProviders('user-a', badTenant)).toEqual([]);
      expect(await lookupUserApiKey('user-a', 'openrouter', badTenant)).toEqual({ status: 'NOT_CONFIGURED' });
      await expect(setUserApiKey('user-a', 'openrouter', 'sk-bad', badTenant)).rejects.toThrow(TenantAccessDeniedError);
      await expect(clearUserApiKey('user-a', 'openrouter', badTenant)).rejects.toThrow(TenantAccessDeniedError);
    }

    // Cross-tenant clear denied without deleting key
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    await expect(clearUserApiKey('user-a', 'openrouter', 'tenant-other')).rejects.toThrow(TenantAccessDeniedError);
    expect(await lookupUserApiKey('user-a', 'openrouter', 'tenant-a')).toEqual({ status: 'FOUND', key: 'sk-list-test' });

    // Authorized clear deletes key
    await clearUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(await lookupUserApiKey('user-a', 'openrouter', 'tenant-a')).toEqual({ status: 'NOT_CONFIGURED' });
  });
});
