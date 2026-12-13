import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getOperatorId, hasDeployToken } from '../operator-identity';

describe('operator-identity', () => {
  const originalToken = process.env.DEPLOY_GUARD_API_TOKEN;

  beforeEach(() => {
    delete process.env.DEPLOY_GUARD_API_TOKEN;
  });

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.DEPLOY_GUARD_API_TOKEN;
    } else {
      process.env.DEPLOY_GUARD_API_TOKEN = originalToken;
    }
  });

  describe('hasDeployToken', () => {
    it('returns true when header matches DEPLOY_GUARD_API_TOKEN', () => {
      process.env.DEPLOY_GUARD_API_TOKEN = 'super-secret-deploy-token';
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': 'super-secret-deploy-token' },
      });
      expect(hasDeployToken(req)).toBe(true);
    });

    it('trims surrounding whitespace on both header and env token', () => {
      process.env.DEPLOY_GUARD_API_TOKEN = '  trimmed-secret  ';
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': '  trimmed-secret  ' },
      });
      expect(hasDeployToken(req)).toBe(true);
    });

    it('returns false when token mismatches (same length)', () => {
      process.env.DEPLOY_GUARD_API_TOKEN = 'secret-token-1';
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': 'secret-token-2' },
      });
      expect(hasDeployToken(req)).toBe(false);
    });

    it('returns false when token mismatches (different length)', () => {
      process.env.DEPLOY_GUARD_API_TOKEN = 'secret-token-1';
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': 'short' },
      });
      expect(hasDeployToken(req)).toBe(false);
    });

    it('returns false when DEPLOY_GUARD_API_TOKEN is unset or blank', () => {
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': 'any-token' },
      });
      expect(hasDeployToken(req)).toBe(false);

      process.env.DEPLOY_GUARD_API_TOKEN = '   ';
      expect(hasDeployToken(req)).toBe(false);
    });

    it('returns false when X-Deploy-Guard-Token header is missing or blank', () => {
      process.env.DEPLOY_GUARD_API_TOKEN = 'valid-secret';
      const missingReq = new Request('https://example.com/api/admin/deploy');
      expect(hasDeployToken(missingReq)).toBe(false);

      const blankReq = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Guard-Token': '   ' },
      });
      expect(hasDeployToken(blankReq)).toBe(false);
    });
  });

  describe('getOperatorId', () => {
    it('returns X-Deploy-Operator header when present', () => {
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { 'X-Deploy-Operator': 'ci-bot' },
      });
      expect(getOperatorId(req)).toBe('ci-bot');
    });

    it('extracts userId from signed admin_challenge_token cookie', () => {
      const payload = btoa(JSON.stringify({ userId: 'admin-42' }))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      const req = new Request('https://example.com/api/admin/deploy', {
        headers: { cookie: `other=1; admin_challenge_token=${payload}.signature123` },
      });
      expect(getOperatorId(req)).toBe('admin-42');
    });

    it('returns unknown when cookie is missing, malformed, or lacks userId', () => {
      expect(getOperatorId(new Request('https://example.com/'))).toBe('unknown');

      const noDotReq = new Request('https://example.com/', {
        headers: { cookie: 'admin_challenge_token=nodothere' },
      });
      expect(getOperatorId(noDotReq)).toBe('unknown');

      const badJsonReq = new Request('https://example.com/', {
        headers: { cookie: 'admin_challenge_token=!!!notbase64!!!.sig' },
      });
      expect(getOperatorId(badJsonReq)).toBe('unknown');

      const noUserPayload = btoa(JSON.stringify({ role: 'admin' }));
      const noUserReq = new Request('https://example.com/', {
        headers: { cookie: `admin_challenge_token=${noUserPayload}.sig` },
      });
      expect(getOperatorId(noUserReq)).toBe('unknown');
    });
  });
});
