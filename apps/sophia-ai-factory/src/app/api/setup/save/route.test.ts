/**
 * Tests for POST /api/setup/save
 *
 * Coverage:
 *   401 when no authenticated user
 *   400 when no LLM key provided (openrouter or anthropic)
 *   200 with openrouter-only
 *   200 with anthropic-only
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/seed/security/csrf', () => ({
  verifyCsrfToken: vi.fn().mockReturnValue(true),
  CSRF_COOKIE_NAME: 'csrf-token',
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: vi.fn(),
}));

vi.mock('@/app/actions/settings', () => ({
  encryptAndSaveSettings: vi.fn(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  setUserApiKey: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from './route';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { setUserApiKey } from '@/tree/byok/user-api-key-store';
import { verifyCsrfToken } from '@/seed/security/csrf';
import { getD1 } from '@/seed/db/client';
import { markSetupOnboardingComplete, persistConfiguredApiKeys } from './setup-save-schema';

const mockGetCurrentUser = vi.mocked(getCurrentUser);
const mockSetUserApiKey = vi.mocked(setUserApiKey);
const mockVerifyCsrfToken = vi.mocked(verifyCsrfToken);
const mockGetD1 = vi.mocked(getD1);
const onboardingRun = vi.fn().mockResolvedValue({});
const onboardingBind = vi.fn(() => ({ run: onboardingRun }));
const onboardingPrepare = vi.fn(() => ({ bind: onboardingBind }));

const MOCK_USER = { id: 'user-1', email: 'test@example.com', name: 'Test' };

const CSRF_TOKEN = 'test-csrf-token-1234567890abcdef';

function makeRequest(body?: unknown): NextRequest {
  const req = new NextRequest('http://localhost/api/setup/save', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'cookie': `csrf-token=${CSRF_TOKEN}`,
      'x-csrf-token': CSRF_TOKEN
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // Manually set the cookie for NextRequest.cookies getter (works in test env)
  req.cookies.set('csrf-token', CSRF_TOKEN);
  return req;
}

describe('POST /api/setup/save', () => {
  it('saves a Studio D-ID pair and leaves whitespace-only optional keys untouched', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const raw = 'studio-user:synthetic:password';
    const response = await POST(makeRequest({ config: {
      OPENROUTER_API_KEY: 'sk-or-synthetic-token',
      DID_API_KEY: raw,
      HEYGEN_API_KEY: ' \t ',
      FAL_API_KEY: '',
    } }));
    expect(response.status).toBe(200);
    expect(mockSetUserApiKey).toHaveBeenCalledWith('user-1', 'd-id', Buffer.from(raw).toString('base64'));
    expect(mockSetUserApiKey).toHaveBeenCalledTimes(2);
    expect(mockSetUserApiKey).not.toHaveBeenCalledWith('user-1', 'heygen', expect.anything());
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // Restore default mock implementations after clearAllMocks
    mockVerifyCsrfToken.mockReturnValue(true);
    mockSetUserApiKey.mockResolvedValue(undefined);
    onboardingRun.mockResolvedValue({});
    mockGetD1.mockResolvedValue({ prepare: onboardingPrepare } as never);
  });

  it.each(['', '   '])('skips a blank setup credential without overwriting an existing key', async (key) => {
    await expect(persistConfiguredApiKeys('user-1', { REPLICATE_API_KEY: key })).resolves.toEqual([]);
    expect(mockSetUserApiKey).not.toHaveBeenCalled();
  });

  it.each(['sk-abc••••••••xyz', '****...1234'])('rejects masked setup credentials before persistence', async (key) => {
    await expect(persistConfiguredApiKeys('user-1', { REPLICATE_API_KEY: key })).rejects.toThrow('Invalid format');
    expect(mockSetUserApiKey).not.toHaveBeenCalled();
  });

  it('returns 401 when no authenticated user', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await POST(
      makeRequest({
        config: { OPENROUTER_API_KEY: 'test-key' },
      }),
    );
    expect(res.status).toBe(401);
    const json = (await res.json()) as { message: string };
    expect(json.message).toBe('Unauthorized');
  });

  it('returns 400 when no LLM key provided (empty config)', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const res = await POST(
      makeRequest({
        config: {
          ELEVENLABS_API_KEY: 'sk_voice',
          DID_API_KEY: 'Basic did',
          MUAPI_API_KEY: 'mu_audio',
        },
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { message: string };
    expect(json.message).toContain('LLM provider key required');
  });

  it('returns 400 when config is entirely empty', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const res = await POST(makeRequest({ config: {} }));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { message: string };
    expect(json.message).toContain('LLM provider key required');
  });

  it('returns 200 with openrouter-only key', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    mockSetUserApiKey.mockResolvedValue(undefined);
    const res = await POST(
      makeRequest({
        config: { OPENROUTER_API_KEY: 'sk-or-test-key' },
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; saved: string[] };
    expect(json.success).toBe(true);
    expect(json.saved).toContain('openrouter');
  });

  it('returns 200 with anthropic-only key', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    mockSetUserApiKey.mockResolvedValue(undefined);
    const res = await POST(
      makeRequest({
        config: { ANTHROPIC_API_KEY: 'sk-ant-test-key' },
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; saved: string[] };
    expect(json.success).toBe(true);
    expect(json.saved).toContain('anthropic');
  });

  it('sets per-user wizard_done cookie on success', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    mockSetUserApiKey.mockResolvedValue(undefined);
    const res = await POST(
      makeRequest({
        config: { OPENROUTER_API_KEY: 'sk-or-test-key' },
      }),
    );
    expect(res.status).toBe(200);
    const setCookieHeader = res.headers.get('set-cookie');
    // Per-user cookie name uses first 12 chars of the user id
    expect(setCookieHeader).toContain(`wizard_done_${MOCK_USER.id.slice(0, 12)}=1`);
  });

  it('returns 400 when an invalid format OpenRouter key is provided', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const res = await POST(
      makeRequest({
        config: { OPENROUTER_API_KEY: 'invalidkey-no-prefix' },
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { message: string };
    expect(json.message).toContain('Invalid format for openrouter');
  });

  it('sanitizes keys by trimming and removing hidden characters before saving', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    mockSetUserApiKey.mockResolvedValue(undefined);
    const res = await POST(
      makeRequest({
        config: { OPENROUTER_API_KEY: '  sk-or-test-key\u200B\n  ' },
      }),
    );
    expect(res.status).toBe(200);
    expect(mockSetUserApiKey).toHaveBeenCalledWith(MOCK_USER.id, 'openrouter', 'sk-or-test-key');
  });

  it('waits for both onboarding persistence writes when they succeed', async () => {
    const run = vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    mockGetD1.mockResolvedValue({ prepare } as never);

    await expect(markSetupOnboardingComplete(MOCK_USER.id)).resolves.toBeUndefined();

    expect(prepare).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('uses the wizard cookie fallback when onboarding persistence fails after credentials are saved', async () => {
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const run = vi.fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('SOP enable failed'));
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    mockGetD1.mockResolvedValue({ prepare } as never);

    const response = await POST(makeRequest({
      config: { OPENROUTER_API_KEY: 'sk-or-test-key' },
    }));

    expect(response.status).toBe(200);
    expect(mockSetUserApiKey).toHaveBeenCalledWith(MOCK_USER.id, 'openrouter', 'sk-or-test-key');
    expect(response.headers.get('set-cookie')).toContain(`wizard_done_${MOCK_USER.id.slice(0, 12)}=1`);
    expect(run).toHaveBeenCalledTimes(2);
  });
});


describe('Setup provider persistence regression', () => {
  it('rejects control characters in opaque fal tokens without persisting', async () => {
    vi.clearAllMocks();
    mockVerifyCsrfToken.mockReturnValue(true);
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    const response = await POST(makeRequest({ config: { OPENROUTER_API_KEY: 'sk-or-synthetic-token', FAL_API_KEY: 'synthetic\nkey-token' } }));
    expect(response.status).toBe(400);
    expect(mockSetUserApiKey).not.toHaveBeenCalled();
  });
  it.each([
    ['HEYGEN_API_KEY', 'heygen', 'synthetic-heygen-token-12345'],
    ['FAL_API_KEY', 'fal-ai', 'synthetic-id:synthetic-secret'],
    ['REPLICATE_API_KEY', 'replicate', 'r8_' + 's'.repeat(32)],
    ['ELEVENLABS_API_KEY', 'elevenlabs', 'synthetic-elevenlabs-token'],
    ['MUAPI_API_KEY', 'muapi', 'synthetic-muapi-token-12345'],
    ['ANTHROPIC_API_KEY', 'anthropic', 'sk-ant-synthetic-token'],
    ['DID_API_KEY', 'd-id', 'c3ludGhldGljLXRlc3QtdG9rZW4='],
  ])('persists %s under the consumer provider ID', async (field, provider, key) => {
    vi.clearAllMocks();
    mockVerifyCsrfToken.mockReturnValue(true);
    mockGetCurrentUser.mockResolvedValue(MOCK_USER as never);
    mockSetUserApiKey.mockResolvedValue(undefined);
    mockGetD1.mockResolvedValue({ prepare: onboardingPrepare } as never);
    const response = await POST(makeRequest({ config: {
      OPENROUTER_API_KEY: 'sk-or-synthetic-token', [field]: key,
    } }));
    expect(response.status).toBe(200);
    expect(mockSetUserApiKey).toHaveBeenCalledWith('user-1', provider, key);
  });
});
