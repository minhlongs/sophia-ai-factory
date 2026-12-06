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
  getUserApiKey,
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
    expect(await resolveUserApiKey('user-a', 'openrouter', 'tenant-a')).toBeNull();
  });

  it('resolves authorized credentials through resolveUserApiKey and getUserApiKey and denies cross-tenant', async () => {
    const syntheticSecret = 'sk-synthetic-authorized-resolve-123';
    await setUserApiKey('user-a', 'openrouter', syntheticSecret, 'tenant-a');

    expect(await resolveUserApiKey('user-a', 'openrouter', 'tenant-a')).toBe(syntheticSecret);
    expect(await getUserApiKey('user-a', 'openrouter', 'tenant-a')).toBe(syntheticSecret);

    // Cross-tenant resolution fails closed
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    expect(await resolveUserApiKey('user-a', 'openrouter', 'tenant-other')).toBeNull();

    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    expect(await getUserApiKey('user-a', 'openrouter', 'tenant-other')).toBeNull();

    // Workspace verification error fails closed without throwing
    mocks.verifyWorkspaceAccess.mockRejectedValueOnce(new Error('workspace db unavailable'));
    expect(await lookupUserApiKey('user-a', 'openrouter', 'tenant-a')).toEqual({ status: 'STORE_UNAVAILABLE' });

    mocks.verifyWorkspaceAccess.mockRejectedValueOnce(new Error('workspace db unavailable'));
    expect(await listUserApiKeyProviders('user-a', 'tenant-a')).toEqual([]);
  });

  it('prevents same-tenant user B from listing, reading, overwriting, or revoking user A credentials in both tables', async () => {
    const secretA = 'sk-user-a-shared-tenant-secret';
    const credA = 'sk-heygen-user-a-shared-tenant';
    await setUserApiKey('user-a', 'openrouter', secretA, 'tenant-shared');
    await setUserCredential('user-a', 'heygen', credA, 'tenant-shared');

    // User B in same tenant sees nothing and cannot resolve or delete User A's keys
    expect(await resolveUserApiKey('user-b', 'openrouter', 'tenant-shared')).toBeNull();
    expect(await listUserApiKeyProviders('user-b', 'tenant-shared')).toEqual([]);
    await clearUserApiKey('user-b', 'openrouter', 'tenant-shared');
    expect(await lookupUserApiKey('user-a', 'openrouter', 'tenant-shared')).toEqual({
      status: 'FOUND',
      key: secretA,
    });

    // Same-tenant isolation on user_provider_credentials
    expect(await getUserCredential('user-b', 'heygen', 'tenant-shared')).toBeNull();
    await deleteUserCredential('user-b', 'heygen', 'tenant-shared');
    expect(await getUserCredential('user-a', 'heygen', 'tenant-shared')).toBe(credA);
  });

  it('encrypts user_provider_credentials at rest (not plaintext), rejects tampering, and fails closed when CREDENTIALS_MASTER_KEY is missing', async () => {
    const syntheticCred = 'sk-heygen-synthetic-vault-88888';
    await setUserCredential('user-a', 'heygen', syntheticCred, 'tenant-a');

    // Raw DB row must NOT contain plaintext secret
    const rawRow = sqlite
      .prepare('SELECT encrypted_value, display_hint FROM user_provider_credentials WHERE user_id = ? AND provider = ?')
      .get('user-a', 'heygen') as { encrypted_value: string; display_hint: string | null };
    expect(rawRow).toBeDefined();
    expect(rawRow.encrypted_value).not.toContain(syntheticCred);
    expect(rawRow.display_hint ?? '').not.toContain(syntheticCred);

    // Tamper stored encrypted_value -> decryption must fail closed (reject or return null)
    const tamperedValue = rawRow.encrypted_value.slice(0, -4) + 'AAAA';
    sqlite
      .prepare('UPDATE user_provider_credentials SET encrypted_value = ? WHERE user_id = ? AND provider = ?')
      .run(tamperedValue, 'user-a', 'heygen');
    let tamperResult: string | null | 'THREW' = null;
    try {
      tamperResult = await getUserCredential('user-a', 'heygen', 'tenant-a');
    } catch {
      tamperResult = 'THREW';
    }
    expect(tamperResult === 'THREW' || tamperResult === null).toBe(true);
    expect(tamperResult).not.toBe(syntheticCred);

    // Missing CREDENTIALS_MASTER_KEY (and BYOK_MASTER_KEY) fails closed on write
    delete process.env.CREDENTIALS_MASTER_KEY;
    delete process.env.BYOK_MASTER_KEY;
    await expect(
      setUserCredential('user-a', 'heygen', 'sk-heygen-nokey', 'tenant-a'),
    ).rejects.toThrow();
  });

  it('fails closed on read when BYOK_MASTER_KEY is missing and never leaks secret in list responses', async () => {
    const syntheticSecret = 'sk-synthetic-masterkey-loss-777';
    await setUserApiKey('user-a', 'openrouter', syntheticSecret, 'tenant-a');

    // List response returns only provider identifiers, never raw credentials
    const providers = await listUserApiKeyProviders('user-a', 'tenant-a');
    expect(providers).toEqual(['openrouter']);
    expect(JSON.stringify(providers)).not.toContain(syntheticSecret);

    // Removing BYOK_MASTER_KEY causes lookup/resolve to fail closed
    delete process.env.BYOK_MASTER_KEY;
    const lookup = await lookupUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(lookup.status).toBe('DECRYPT_FAILED');
    expect(await resolveUserApiKey('user-a', 'openrouter', 'tenant-a')).toBeNull();
  });

  it('prevents credential ownership hijacking via parameter manipulation or cross-user ciphertext replay (AAD)', async () => {
    const secretA = 'sk-user-a-aad-bound-secret';
    await setUserApiKey('user-a', 'openrouter', secretA, 'tenant-a');

    // Copy User A's encrypted blob directly into User B's row in SQLite
    const rowA = sqlite
      .prepare('SELECT encrypted_key, key_version FROM user_api_keys WHERE user_id = ? AND provider = ?')
      .get('user-a', 'openrouter') as { encrypted_key: Uint8Array; key_version: number };
    sqlite
      .prepare('INSERT INTO user_api_keys (user_id, provider, encrypted_key, key_version) VALUES (?, ?, ?, ?)')
      .run('user-b', 'openrouter', rowA.encrypted_key, rowA.key_version);

    // User B cannot decrypt User A's ciphertext because AES-GCM AAD binds to user_id
    const replayLookup = await lookupUserApiKey('user-b', 'openrouter', 'tenant-a');
    expect(replayLookup.status).toBe('DECRYPT_FAILED');
    expect(await resolveUserApiKey('user-b', 'openrouter', 'tenant-a')).toBeNull();

    // User B writing their own key cannot overwrite User A's key
    await setUserApiKey('user-b', 'openrouter', 'sk-user-b-own', 'tenant-a');
    expect(await lookupUserApiKey('user-a', 'openrouter', 'tenant-a')).toEqual({
      status: 'FOUND',
      key: secretA,
    });
  });

  it('never falls back to Founder-funded platform env keys on invalid BYOK, tampered key, disabled flag, or cross-tenant denial', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-founder-platform-secret-never-leak';
    process.env.HEYGEN_API_KEY = 'sk-founder-heygen-secret-never-leak';

    // 1. Tampered ciphertext -> null (never platform env key)
    await setUserApiKey('user-a', 'openrouter', 'sk-user-a-valid', 'tenant-a');
    const rawRow = sqlite
      .prepare('SELECT encrypted_key FROM user_api_keys WHERE user_id = ? AND provider = ?')
      .get('user-a', 'openrouter') as { encrypted_key: Uint8Array };
    const tampered = new Uint8Array(rawRow.encrypted_key);
    tampered[tampered.length - 1] ^= 0xff;
    sqlite
      .prepare('UPDATE user_api_keys SET encrypted_key = ? WHERE user_id = ? AND provider = ?')
      .run(tampered, 'user-a', 'openrouter');

    const tamperedResolved = await resolveUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(tamperedResolved).toBeNull();
    expect(tamperedResolved).not.toBe(process.env.OPENROUTER_API_KEY);

    // 2. Cross-tenant denial -> null (never platform env key)
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);
    const crossTenantResolved = await resolveUserApiKey('user-a', 'openrouter', 'tenant-other');
    expect(crossTenantResolved).toBeNull();
    expect(crossTenantResolved).not.toBe(process.env.OPENROUTER_API_KEY);

    // 3. BYOK_ENABLED=0 -> null (never platform env key)
    process.env.BYOK_ENABLED = '0';
    const disabledResolved = await resolveUserApiKey('user-a', 'openrouter', 'tenant-a');
    expect(disabledResolved).toBeNull();
    expect(disabledResolved).not.toBe(process.env.OPENROUTER_API_KEY);

    // 4. Vault getSafeKey with missing user credential -> never returns Founder env key
    process.env.BYOK_ENABLED = '1';
    const provider = { id: 'heygen', name: 'HeyGen' } as ProviderConfig;
    let vaultKey: string | null = null;
    try {
      vaultKey = await getSafeKey('tenant-a', provider, 'user-without-heygen');
    } catch {
      vaultKey = null;
    }
    expect(vaultKey).not.toBe(process.env.HEYGEN_API_KEY);
  });
});
