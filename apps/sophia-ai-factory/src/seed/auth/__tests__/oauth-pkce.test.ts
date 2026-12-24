import { createHash } from 'crypto';
import { describe, it, expect } from 'vitest';
import { generatePkcePair } from '@/seed/auth/oauth-pkce';

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

describe('generatePkcePair', () => {
  it('generates a valid RFC 7636 S256 PKCE verifier and challenge', async () => {
    const pair = await generatePkcePair();

    expect(pair.codeChallengeMethod).toBe('S256');
    expect(pair.codeVerifier).toMatch(BASE64URL_RE);
    expect(pair.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(pair.codeVerifier.length).toBeLessThanOrEqual(128);

    expect(pair.codeChallenge).toMatch(BASE64URL_RE);
    expect(pair.codeChallenge.length).toBe(43);

    const expectedChallenge = createHash('sha256')
      .update(pair.codeVerifier, 'ascii')
      .digest('base64url');
    expect(pair.codeChallenge).toBe(expectedChallenge);
  });

  it('produces unique verifiers and challenges across calls', async () => {
    const first = await generatePkcePair();
    const second = await generatePkcePair();

    expect(first.codeVerifier).not.toBe(second.codeVerifier);
    expect(first.codeChallenge).not.toBe(second.codeChallenge);
  });
});
