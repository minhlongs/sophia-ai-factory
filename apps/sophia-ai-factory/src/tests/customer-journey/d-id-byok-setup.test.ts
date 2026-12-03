// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST as verifyKey } from '@/app/api/setup-wizard/validate-key/route';
import { GET as listKeys, POST as saveKey } from '@/app/api/user/byok/route';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { NodeSqliteStatement } from '@/seed/db/node-sqlite/statement';
import { lookupUserApiKey, setUserApiKey } from '@/tree/byok/user-api-key-store';
import { requestKeyValidation, validateAndSaveConfiguredKeys } from '@/tree/components/setup-wizard/steps/use-setup-wizard-actions';
import { INITIAL_WIZARD_CONFIG } from '@/tree/components/setup-wizard/steps/use-setup-wizard-helpers';

vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/seed/db/client', () => ({ getD1: vi.fn() }));
vi.mock('@/tree/signals/track', () => ({ track: vi.fn() }));

const userId = 'd-id-setup-test-owner';
const studioKey = 'studio-test-user:synthetic:p@ssword';
const encoded = Buffer.from(studioKey).toString('base64');
let sqlite: DatabaseSync;

beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE user_api_keys (
      user_id TEXT NOT NULL, provider TEXT NOT NULL, encrypted_key BLOB NOT NULL,
      key_version INTEGER, key_validated_at INTEGER, cooldown_until INTEGER,
      last_receipt_json TEXT, capability_mask TEXT, monthly_budget_usd REAL,
      updated_at TEXT NOT NULL, PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE key_versions (
      key_type TEXT NOT NULL, version INTEGER NOT NULL, encrypted_key TEXT NOT NULL,
      rotated_at TEXT, is_active INTEGER NOT NULL, UNIQUE (key_type, version)
    );
  `);
  vi.mocked(getCurrentUser).mockResolvedValue({ id: userId } as Awaited<ReturnType<typeof getCurrentUser>>);
  vi.mocked(getD1).mockResolvedValue({ prepare: (query: string) => new NodeSqliteStatement(sqlite, query) } as unknown as Awaited<ReturnType<typeof getD1>>);
  vi.stubEnv('BYOK_MASTER_KEY', Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'));
  await setUserApiKey(userId, 'heygen', 'synthetic-stored-heygen-key');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sqlite.close();
});

function encryptedRow(provider: string) {
  const row = sqlite.prepare('SELECT encrypted_key FROM user_api_keys WHERE user_id = ? AND provider = ?')
    .get(userId, provider) as { encrypted_key: Uint8Array } | undefined;
  return row?.encrypted_key;
}

it('keeps the D-ID key accepted by Verify encrypted and configured after Continue and reload', async () => {
  const previous = encryptedRow('heygen');
  const upstream = vi.fn(async (init?: RequestInit) => {
    const correctAuth = new Headers(init?.headers).get('Authorization') === `Basic ${encoded}`;
    return new Response(null, { status: correctAuth ? 200 : 401 });
  });
  const saveRequests = vi.fn(async (request: NextRequest) => saveKey(request));
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === 'https://api.d-id.com/credits' && init?.method === 'GET') return upstream(init);
    if (url === '/api/setup-wizard/validate-key') return verifyKey(new NextRequest(`http://localhost${url}`, { method: init?.method, headers: init?.headers, body: init?.body }));
    if (url === '/api/user/byok' && init?.method === 'POST') return saveRequests(new NextRequest(`http://localhost${url}`, { method: init?.method, headers: init?.headers, body: init?.body }));
    throw new Error('Unexpected fetch in D-ID onboarding test');
  });

  expect(await requestKeyValidation('d-id', studioKey, 'Verify failed')).toMatchObject({ valid: true });
  const verifyAgain = vi.fn();
  await expect(validateAndSaveConfiguredKeys({
    config: { ...INITIAL_WIZARD_CONFIG, DID_API_KEY: studioKey, HEYGEN_API_KEY: ' \t ' },
    status: { DID_API_KEY: 'valid' },
    verifyKey: verifyAgain,
    saveFailedFallback: 'Save failed',
  })).resolves.toEqual(['d-id']);
  expect(verifyAgain).not.toHaveBeenCalled();
  expect(upstream).toHaveBeenCalledTimes(1);
  expect(saveRequests).toHaveBeenCalledTimes(1);
  expect(encryptedRow('heygen')).toEqual(previous);
  const stored = encryptedRow('d-id');
  expect(stored).toBeInstanceOf(Uint8Array);
  expect(Buffer.from(stored as Uint8Array).includes(Buffer.from(encoded))).toBe(false);
  expect(await lookupUserApiKey(userId, 'd-id')).toEqual({ status: 'FOUND', key: encoded });

  // A fresh load obtains only provider identifiers from the same endpoint the wizard uses.
  const reloaded = await listKeys();
  expect(reloaded.status).toBe(200);
  expect(await reloaded.json()).toEqual({ providers: ['d-id', 'heygen'] });
});
