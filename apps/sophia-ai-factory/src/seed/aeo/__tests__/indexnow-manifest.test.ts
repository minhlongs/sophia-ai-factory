import { describe, expect, it } from 'vitest';
import {
  CORE_PUBLIC_PATHS,
  INDEXNOW_KEY,
  buildIndexNowSubmissionPayload,
  getAllBilingualUrls,
} from '@/seed/aeo/indexnow-manifest';
import { SOPHIA_BASE_URL } from '@/seed/aeo/ground-truth-catalog';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { OPENAPI_SERVERS } from '@/seed/openapi/specs/info';

describe('IndexNow manifest & OpenAPI canonical domain', () => {
  it('excludes dead /status route from CORE_PUBLIC_PATHS and bilingual URL list', () => {
    expect((CORE_PUBLIC_PATHS as readonly string[]).includes('/status')).toBe(false);

    const urls = getAllBilingualUrls();
    expect(urls.some((url) => url.endsWith('/vi/status') || url.endsWith('/en/status'))).toBe(false);
  });

  it('derives IndexNow host and keyLocation from SOPHIA_BASE_URL without retired domains', () => {
    const payload = buildIndexNowSubmissionPayload();
    const expectedHost = new URL(SOPHIA_BASE_URL).host;

    expect(payload.host).toBe(expectedHost);
    expect(payload.host).not.toContain('agencyos-openclaw.workers.dev');
    expect(payload.key).toBe(INDEXNOW_KEY);
    expect(payload.keyLocation).toBe(`${SOPHIA_BASE_URL}/api/aeo/indexnow`);
    expect(payload.urlList.every((u) => !u.includes('agencyos-openclaw.workers.dev'))).toBe(true);
  });

  it('sets OPENAPI_SERVERS production URL from getDefaultPublicOrigin()', () => {
    const expectedOrigin = getDefaultPublicOrigin({ ...process.env, NODE_ENV: 'production' });
    expect(OPENAPI_SERVERS[0].url).toBe(expectedOrigin);
    expect(OPENAPI_SERVERS[0].url).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    expect(OPENAPI_SERVERS[0].url).not.toContain('agencyos-openclaw.workers.dev');
  });
});
