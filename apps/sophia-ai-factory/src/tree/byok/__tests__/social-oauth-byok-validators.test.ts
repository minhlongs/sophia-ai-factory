/**
 * Unit tests for TikTok & Instagram OAuth BYOK validators and /api/user/byok schemas.
 *
 * @module tree/byok/__tests__/social-oauth-byok-validators.test
 */

import { describe, expect, it } from 'vitest';
import { validateProviderKey } from '@/tree/byok/validators/key-dispatcher';
import { DeleteSchema, PostSchema, PROVIDERS } from '@/app/api/user/byok/byok-route-helpers';

describe('TikTok & Instagram OAuth BYOK Providers', () => {
  it('registers tiktok_oauth and instagram_oauth in PROVIDERS and DeleteSchema', () => {
    expect(PROVIDERS).toContain('tiktok_oauth');
    expect(PROVIDERS).toContain('instagram_oauth');
    expect(DeleteSchema.safeParse({ provider: 'tiktok_oauth' }).success).toBe(true);
    expect(DeleteSchema.safeParse({ provider: 'instagram_oauth' }).success).toBe(true);
  });

  describe('tiktok_oauth validator & PostSchema', () => {
    it('accepts valid clientKey/clientSecret JSON with optional https redirectUri', () => {
      const payload = JSON.stringify({
        clientKey: 'aw123456',
        clientSecret: 'tt_secret_12345678',
        redirectUri: 'https://aff.mekongmind.com/api/oauth/tiktok/callback',
      });
      expect(validateProviderKey('tiktok_oauth', payload).ok).toBe(true);
      expect(PostSchema.safeParse({ provider: 'tiktok_oauth', key: payload }).success).toBe(true);
    });

    it('accepts snake_case and clientId alias fields without redirectUri', () => {
      const snakePayload = JSON.stringify({
        client_key: 'aw987654',
        client_secret: 'tt_secret_87654321',
      });
      expect(validateProviderKey('tiktok_oauth', snakePayload).ok).toBe(true);

      const aliasPayload = JSON.stringify({
        clientId: 'aw112233',
        clientSecret: 'tt_secret_11223344',
      });
      expect(validateProviderKey('tiktok_oauth', aliasPayload).ok).toBe(true);
    });

    it('rejects malformed JSON, short credentials, and non-https or internal redirectUri', () => {
      const invalidPayloads = [
        'not-json-at-all',
        '["array-not-object"]',
        JSON.stringify({ clientKey: 'short', clientSecret: 'tt_secret_12345678' }),
        JSON.stringify({ clientKey: 'aw123456', clientSecret: 'short77' }),
        JSON.stringify({
          clientKey: 'aw123456',
          clientSecret: 'tt_secret_12345678',
          redirectUri: 'http://aff.mekongmind.com/callback',
        }),
        JSON.stringify({
          clientKey: 'aw123456',
          clientSecret: 'tt_secret_12345678',
          redirectUri: 'https://127.0.0.1/callback',
        }),
      ];

      for (const payload of invalidPayloads) {
        expect(validateProviderKey('tiktok_oauth', payload).ok).toBe(false);
        expect(PostSchema.safeParse({ provider: 'tiktok_oauth', key: payload }).success).toBe(false);
      }
    });
  });

  describe('instagram_oauth validator & PostSchema', () => {
    it('accepts valid appId/appSecret JSON with optional https redirectUri', () => {
      const payload = JSON.stringify({
        appId: '1234567890',
        appSecret: 'ig_secret_abcdef1234',
        redirectUri: 'https://aff.mekongmind.com/api/oauth/instagram/callback',
      });
      expect(validateProviderKey('instagram_oauth', payload).ok).toBe(true);
      expect(PostSchema.safeParse({ provider: 'instagram_oauth', key: payload }).success).toBe(true);
    });

    it('accepts snake_case and clientId/clientSecret alias fields without redirectUri', () => {
      const snakePayload = JSON.stringify({
        app_id: '9876543210',
        app_secret: 'ig_secret_98765432',
      });
      expect(validateProviderKey('instagram_oauth', snakePayload).ok).toBe(true);

      const aliasPayload = JSON.stringify({
        clientId: '5566778899',
        clientSecret: 'ig_secret_55667788',
      });
      expect(validateProviderKey('instagram_oauth', aliasPayload).ok).toBe(true);
    });

    it('rejects malformed JSON, short credentials, and non-https or internal redirectUri', () => {
      const invalidPayloads = [
        '{broken-json',
        'null',
        JSON.stringify({ appId: '12345', appSecret: 'ig_secret_abcdef1234' }),
        JSON.stringify({ appId: '1234567890', appSecret: 'short77' }),
        JSON.stringify({
          appId: '1234567890',
          appSecret: 'ig_secret_abcdef1234',
          redirectUri: 'http://example.com/callback',
        }),
        JSON.stringify({
          appId: '1234567890',
          appSecret: 'ig_secret_abcdef1234',
          redirectUri: 'https://169.254.169.254/latest/meta-data',
        }),
      ];

      for (const payload of invalidPayloads) {
        expect(validateProviderKey('instagram_oauth', payload).ok).toBe(false);
        expect(PostSchema.safeParse({ provider: 'instagram_oauth', key: payload }).success).toBe(false);
      }
    });
  });
});
