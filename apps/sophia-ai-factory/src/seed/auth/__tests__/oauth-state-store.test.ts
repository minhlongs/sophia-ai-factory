import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { storeOauthState, consumeOauthState } from '../oauth-state-store';

function createMemoryD1() {
  const rows = new Map<
    string,
    { state_nonce: string; user_id: string; provider: string; payload_encrypted: string; expires_at: number }
  >();

  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async run() {
              if (sql.startsWith('INSERT INTO oauth_state_store')) {
                const [state_nonce, user_id, provider, payload_encrypted, expires_at] = args as [
                  string,
                  string,
                  string,
                  string,
                  number,
                ];
                rows.set(state_nonce, { state_nonce, user_id, provider, payload_encrypted, expires_at });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith('DELETE FROM oauth_state_store')) {
                const [nonce] = args as [string];
                const deleted = rows.delete(nonce);
                return { meta: { changes: deleted ? 1 : 0 } };
              }
              return { meta: { changes: 0 } };
            },
            async first<T>() {
              if (sql.includes('AND provider = ?2')) {
                const [nonce, provider] = args as [string, string];
                const row = rows.get(nonce);
                if (!row || row.provider !== provider) return null;
                return { payload_encrypted: row.payload_encrypted, expires_at: row.expires_at } as T;
              }
              const [nonce] = args as [string];
              const row = rows.get(nonce);
              if (!row) return null;
              return { payload_encrypted: row.payload_encrypted, expires_at: row.expires_at } as T;
            },
          };
        },
      };
    },
  };
}

describe('oauth-state-store (F28 single-use provider-bound nonce)', () => {
  const originalKey = process.env.OAUTH_TOKEN_ENC_KEY;

  beforeEach(() => {
    process.env.OAUTH_TOKEN_ENC_KEY = 'a'.repeat(64);
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.OAUTH_TOKEN_ENC_KEY;
    } else {
      process.env.OAUTH_TOKEN_ENC_KEY = originalKey;
    }
  });

  it('stores and consumes a single-use nonce bound to expectedProvider', async () => {
    const db = createMemoryD1();
    const nonce = await storeOauthState('youtube', 'user-1', { userId: 'user-1', codeVerifier: 'v1' }, db);

    // Cross-provider consumption is rejected without consuming the nonce
    expect(await consumeOauthState(nonce, db, 'tiktok')).toBeNull();

    // Correct provider succeeds once
    expect(await consumeOauthState(nonce, db, 'youtube')).toEqual({
      userId: 'user-1',
      codeVerifier: 'v1',
    });

    // Replay is rejected
    expect(await consumeOauthState(nonce, db, 'youtube')).toBeNull();
  });

  it('supports optional expectedProvider omission for legacy callers', async () => {
    const db = createMemoryD1();
    const nonce = await storeOauthState('mastodon', 'user-2', { userId: 'user-2' }, db);
    expect(await consumeOauthState(nonce, db)).toEqual({ userId: 'user-2' });
  });

  it('rejects and deletes expired nonces', async () => {
    const db = createMemoryD1();
    const nonce = await storeOauthState('instagram', 'user-3', { userId: 'user-3' }, db, -10);
    expect(await consumeOauthState(nonce, db, 'instagram')).toBeNull();
    expect(db.rows.has(nonce)).toBe(false);
  });

  it('returns null when delete race removes nonce before consumption', async () => {
    const db = createMemoryD1();
    const nonce = await storeOauthState('tiktok', 'user-4', { userId: 'user-4' }, db);
    const racedDb = {
      prepare(sql: string) {
        if (sql.startsWith('DELETE')) {
          return { bind: () => ({ run: vi.fn().mockResolvedValue({ meta: { changes: 0 } }), first: vi.fn() }) };
        }
        return db.prepare(sql);
      },
    };
    expect(await consumeOauthState(nonce, racedDb, 'tiktok')).toBeNull();
  });
});
