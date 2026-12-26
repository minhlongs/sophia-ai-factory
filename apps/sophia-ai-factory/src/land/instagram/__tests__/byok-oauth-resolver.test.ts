import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockLookupUserApiKey } = vi.hoisted(() => ({
  mockLookupUserApiKey: vi.fn(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mockLookupUserApiKey,
}));

import {
  INSTAGRAM_OAUTH_BYOK_PROVIDER,
  parseByokInstagramOAuthConfig,
  resolveInstagramOAuthCredentialsForUser,
} from '@/land/instagram/oauth/byok-oauth-resolver';

describe('Instagram BYOK OAuth resolver', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('parseByokInstagramOAuthConfig', () => {
    it('parses appId/appSecret config with optional public HTTPS redirectUri', () => {
      const parsed = parseByokInstagramOAuthConfig(
        JSON.stringify({
          appId: 'ig_app_123',
          appSecret: 'ig_secret_456',
          redirectUri: 'https://tenant.example.com/api/oauth/instagram/callback',
        }),
      );
      expect(parsed).toEqual({
        appId: 'ig_app_123',
        appSecret: 'ig_secret_456',
        redirectUri: 'https://tenant.example.com/api/oauth/instagram/callback',
      });
    });

    it('accepts snake_case and clientId/clientSecret aliases', () => {
      expect(
        parseByokInstagramOAuthConfig(
          JSON.stringify({ app_id: 'aid_1', app_secret: 'as_1' }),
        ),
      ).toEqual({ appId: 'aid_1', appSecret: 'as_1' });

      expect(
        parseByokInstagramOAuthConfig(
          JSON.stringify({ clientId: 'cid_1', clientSecret: 'cs_1' }),
        ),
      ).toEqual({ appId: 'cid_1', appSecret: 'cs_1' });
    });

    it('returns null for missing fields, invalid JSON, or unsafe redirectUri', () => {
      expect(parseByokInstagramOAuthConfig('{bad')).toBeNull();
      expect(parseByokInstagramOAuthConfig(JSON.stringify({ appId: 'only-id' }))).toBeNull();
      expect(
        parseByokInstagramOAuthConfig(
          JSON.stringify({
            appId: 'aid',
            appSecret: 'as',
            redirectUri: 'http://localhost:3000/callback',
          }),
        ),
      ).toBeNull();
    });
  });

  describe('resolveInstagramOAuthCredentialsForUser', () => {
    it('returns null for blank userId without querying store', async () => {
      expect(await resolveInstagramOAuthCredentialsForUser('   ')).toBeNull();
      expect(await resolveInstagramOAuthCredentialsForUser(undefined)).toBeNull();
      expect(mockLookupUserApiKey).not.toHaveBeenCalled();
    });

    it('resolves valid BYOK credentials and forwards tenantId when provided', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({
        status: 'FOUND',
        key: JSON.stringify({ appId: 'byok_ig_app', appSecret: 'byok_ig_secret' }),
      });

      const creds = await resolveInstagramOAuthCredentialsForUser('user-99', 'tenant-3');
      expect(creds).toEqual({ appId: 'byok_ig_app', appSecret: 'byok_ig_secret' });
      expect(mockLookupUserApiKey).toHaveBeenCalledWith(
        'user-99',
        INSTAGRAM_OAUTH_BYOK_PROVIDER,
        'tenant-3',
      );
    });

    it('omits tenantId for personal accounts when tenantId equals userId', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({
        status: 'FOUND',
        key: JSON.stringify({ appId: 'personal_ig_app', appSecret: 'personal_ig_secret' }),
      });

      const creds = await resolveInstagramOAuthCredentialsForUser('user-99', 'user-99');
      expect(creds).toEqual({ appId: 'personal_ig_app', appSecret: 'personal_ig_secret' });
      expect(mockLookupUserApiKey).toHaveBeenCalledWith('user-99', INSTAGRAM_OAUTH_BYOK_PROVIDER);
    });

    it('returns null on NOT_FOUND or store error', async () => {
      mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_FOUND' });
      expect(await resolveInstagramOAuthCredentialsForUser('user-99')).toBeNull();

      mockLookupUserApiKey.mockRejectedValueOnce(new Error('D1 error'));
      expect(await resolveInstagramOAuthCredentialsForUser('user-99')).toBeNull();
    });
  });
});
