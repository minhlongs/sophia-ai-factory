import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockLookupUserApiKey } = vi.hoisted(() => ({
  mockLookupUserApiKey: vi.fn(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mockLookupUserApiKey,
}));

import {
  TIKTOK_OAUTH_BYOK_PROVIDER,
  parseByokTikTokOAuthConfig,
  resolveTikTokOAuthCredentialsForUser,
} from '@/land/tiktok/oauth/byok-oauth-resolver';

describe('TikTok BYOK OAuth resolver', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('parseByokTikTokOAuthConfig', () => {
    it('parses camelCase config with optional public HTTPS redirectUri', () => {
      const parsed = parseByokTikTokOAuthConfig(
        JSON.stringify({
          clientKey: 'tt_key_123',
          clientSecret: 'tt_secret_456',
          redirectUri: 'https://tenant.example.com/api/oauth/tiktok/callback',
        }),
      );
      expect(parsed).toEqual({
        clientKey: 'tt_key_123',
        clientSecret: 'tt_secret_456',
        redirectUri: 'https://tenant.example.com/api/oauth/tiktok/callback',
      });
    });

    it('accepts snake_case and clientId aliases', () => {
      expect(
        parseByokTikTokOAuthConfig(
          JSON.stringify({ client_key: 'ck_1', client_secret: 'cs_1' }),
        ),
      ).toEqual({ clientKey: 'ck_1', clientSecret: 'cs_1' });

      expect(
        parseByokTikTokOAuthConfig(
          JSON.stringify({ clientId: 'cid_1', clientSecret: 'cs_2' }),
        ),
      ).toEqual({ clientKey: 'cid_1', clientSecret: 'cs_2' });
    });

    it('returns null for missing fields, invalid JSON, or unsafe redirectUri', () => {
      expect(parseByokTikTokOAuthConfig('not-json')).toBeNull();
      expect(parseByokTikTokOAuthConfig(JSON.stringify({ clientKey: 'only-key' }))).toBeNull();
      expect(
        parseByokTikTokOAuthConfig(
          JSON.stringify({
            clientKey: 'ck',
            clientSecret: 'cs',
            redirectUri: 'http://127.0.0.1/callback',
          }),
        ),
      ).toBeNull();
    });
  });

  describe('resolveTikTokOAuthCredentialsForUser', () => {
    it('returns null for blank userId without querying store', async () => {
      expect(await resolveTikTokOAuthCredentialsForUser('')).toBeNull();
      expect(await resolveTikTokOAuthCredentialsForUser(null)).toBeNull();
      expect(mockLookupUserApiKey).not.toHaveBeenCalled();
    });

    it('resolves valid BYOK credentials and forwards tenantId when provided', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({
        status: 'FOUND',
        key: JSON.stringify({ clientKey: 'byok_tt_key', clientSecret: 'byok_tt_secret' }),
      });

      const creds = await resolveTikTokOAuthCredentialsForUser('user-42', 'tenant-7');
      expect(creds).toEqual({ clientKey: 'byok_tt_key', clientSecret: 'byok_tt_secret' });
      expect(mockLookupUserApiKey).toHaveBeenCalledWith(
        'user-42',
        TIKTOK_OAUTH_BYOK_PROVIDER,
        'tenant-7',
      );
    });

    it('omits tenantId for personal accounts when tenantId equals userId', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({
        status: 'FOUND',
        key: JSON.stringify({ clientKey: 'personal_tt_key', clientSecret: 'personal_tt_secret' }),
      });

      const creds = await resolveTikTokOAuthCredentialsForUser('user-42', 'user-42');
      expect(creds).toEqual({ clientKey: 'personal_tt_key', clientSecret: 'personal_tt_secret' });
      expect(mockLookupUserApiKey).toHaveBeenCalledWith('user-42', TIKTOK_OAUTH_BYOK_PROVIDER);
    });

    it('returns null on NOT_FOUND or store error', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_FOUND' });
      expect(await resolveTikTokOAuthCredentialsForUser('user-42')).toBeNull();

      mockLookupUserApiKey.mockRejectedValueOnce(new Error('D1 unavailable'));
      expect(await resolveTikTokOAuthCredentialsForUser('user-42')).toBeNull();
    });
  });
});
