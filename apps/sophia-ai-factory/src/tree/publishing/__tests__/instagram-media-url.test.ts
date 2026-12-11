// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NonRetriableError } from 'inngest';
import { resolveInstagramVideoUrl } from '../instagram-media-url';

const VALID_SHA = 'a'.repeat(64);
const VALID_R2_URI = `r2://private/distribution/org-1/user-1/art-1/v1-${VALID_SHA}.mp4`;

describe('resolveInstagramVideoUrl', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'test-signing-secret-0123456789abcdef';
    process.env.NEXT_PUBLIC_APP_URL = 'https://sophia-ai-factory.minhlong-rice.workers.dev';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('passes through regular HTTPS URLs unchanged', async () => {
    await expect(resolveInstagramVideoUrl('https://cdn.example.com/reel.mp4')).resolves.toBe(
      'https://cdn.example.com/reel.mp4',
    );
  });

  it('fails closed on non-canonical r2:// URIs', async () => {
    await expect(
      resolveInstagramVideoUrl('r2://backups/dump.sql', { ownerUserId: 'user-1' }),
    ).rejects.toThrow(NonRetriableError);
  });

  it('fails closed when ownerUserId is omitted (prevents IDOR token minting)', async () => {
    await expect(resolveInstagramVideoUrl(VALID_R2_URI)).rejects.toThrow(
      /CROSS_USER_PRIVATE_MEDIA_DENIED/,
    );
  });

  it('fails closed when ownerUserId does not match URI owner', async () => {
    await expect(
      resolveInstagramVideoUrl(VALID_R2_URI, { ownerUserId: 'attacker-2' }),
    ).rejects.toThrow(/CROSS_USER_PRIVATE_MEDIA_DENIED/);
  });

  it('mints a signed /api/publishing/media URL when owner matches', async () => {
    const signedUrl = await resolveInstagramVideoUrl(VALID_R2_URI, {
      ownerUserId: 'user-1',
      ownerOrgId: 'org-1',
    });
    expect(signedUrl).toMatch(
      /^https:\/\/sophia-ai-factory\.minhlong-rice\.workers\.dev\/api\/publishing\/media\?token=/,
    );
  });
});
