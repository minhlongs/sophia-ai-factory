import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleTestAndSave } from '../api-keys-manager-handlers';

vi.mock('@/seed/security/use-csrf-token', () => ({ getCsrfHeaders: () => ({}) }));

describe('Settings verify and save lifecycle', () => {
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); });

  it.each(['', 'sk-test••••••••suffix', 'sk-test********suffix'])('never sends placeholder %s', async (key) => {
    expect((await handleTestAndSave('muapi', key)).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(['service-user:secret123', 'Basic service-user:secret123', 'Basic c2VydmljZS11c2VyOnNlY3JldDEyMw=='])(
    'verifies and saves the same D-ID input %s', async (key) => {
      vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ok: true }))
        .mockResolvedValueOnce(Response.json({ ok: true }));
      expect((await handleTestAndSave('d-id', key)).ok).toBe(true);
      expect(fetch).toHaveBeenNthCalledWith(1, '/api/setup-wizard/validate-key', expect.objectContaining({
        body: JSON.stringify({ provider: 'd-id', api_key: key }),
      }));
      expect(fetch).toHaveBeenNthCalledWith(2, '/api/user/byok', expect.objectContaining({
        body: JSON.stringify({ provider: 'd-id', key }),
      }));
    },
  );

  it('does not save after failed verification', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ok: false }, { status: 503 }));
    expect((await handleTestAndSave('muapi', 'valid-token-123456')).ok).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reports failed persistence instead of saved', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(Response.json({ error: 'Storage unavailable' }, { status: 503 }));
    expect(await handleTestAndSave('muapi', 'valid-token-123456')).toMatchObject({ ok: false });
  });
});
